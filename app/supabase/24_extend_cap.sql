-- ============================================================================
-- *** เลิกใช้แล้ว — ใช้ 25_extend_max.sql แทน (ห้ามรันทับ) ***
-- ต่อเวลาอัตโนมัติได้ไม่เกิน 60 นาทีนับจากเวลาเปิดรับ
--
-- เดิม (22_auto_extend.sql) ต่อครั้งละ 5 นาทีไม่จำกัดรอบ
-- ใหม่: รอบสุดท้ายปิดตรง 60 นาทีหลังเปิดรับ แล้วไม่ต่ออีก
-- งานที่ตั้งเวลาปิดไว้ตั้งแต่ 60 นาทีขึ้นไป จะไม่ต่อเวลาเลย ปิดตามที่ตั้ง
--
-- มีผลกับทุกงานที่ยังไม่ปิดรับ · รันซ้ำได้ ไม่แก้ข้อมูล · ย้อนกลับ: รัน submit_bid ของ 22
--   cat ~/Desktop/supplier-bidding/app/supabase/24_extend_cap.sql | pbcopy
-- ============================================================================

create or replace function public.submit_bid(
  p_tender uuid,
  p_lines  jsonb,      -- [{"item_id":"uuid","unit_price":41.50}, ...]
  p_note   text default null,
  p_files  jsonb default '[]'::jsonb  -- [{"file_name":"q.pdf","file_path":"...","size_bytes":1234}]
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_t public.tenders;
  v_supplier uuid := public.my_supplier_id();
  v_bid public.bids;
  v_total numeric := 0;
  v_missing int;
  v_is_new boolean;
  v_old_total numeric;
  v_new_close timestamptz;
  v_round int;
  -- กันปาดหน้านาทีสุดท้าย: ยื่น/ลดราคาในช่วง c_window ก่อนปิดรับ = เลื่อนเวลาปิดออกไปอีก c_extend
  -- แก้ตัวเลขที่นี่ แล้วแก้ LAST_MINUTES / EXTEND_MINUTES ใน src/lib/format.js ให้ตรงกัน
  c_window constant interval := interval '1 minute';
  c_extend constant interval := interval '5 minutes';
  -- เพดาน: ต่อเวลาได้ไม่เกิน c_max นับจากเวลาเปิดรับ (แก้ MAX_MINUTES ใน format.js ให้ตรงกัน)
  c_max    constant interval := interval '60 minutes';
begin
  if v_supplier is null then
    raise exception 'บัญชีนี้ไม่ใช่ผู้ขาย จึงยื่นราคาไม่ได้';
  end if;
  if public.must_change_password() then
    raise exception 'กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน เพื่อไม่ให้ผู้อื่นยื่นราคาในนามบริษัทของท่านได้';
  end if;

  -- ล็อกแถวประกาศ: ราคาที่เข้ามาพร้อมกันต้องต่อคิว จึงอ่านเวลาปิดล่าสุดเสมอ
  -- (ไม่ต่อเวลาซ้อน 2 รอบจากสองรายที่กดพร้อมกัน และชนกับการเปิดซองไม่ได้)
  select * into v_t from public.tenders where id = p_tender for update;
  if v_t.id is null then raise exception 'ไม่พบประกาศนี้'; end if;
  if not public.is_invited(p_tender) then
    raise exception 'บริษัทของท่านไม่ได้รับเชิญในงานนี้';
  end if;
  if now() < v_t.opens_at then raise exception 'ยังไม่ถึงเวลาเปิดรับราคา'; end if;
  if now() > v_t.closes_at then raise exception 'ปิดรับราคาแล้ว (%)', to_char(v_t.closes_at at time zone 'Asia/Bangkok','DD Mon YY HH24:MI'); end if;
  if v_t.unsealed_at is not null then raise exception 'เปิดซองแล้ว จึงยื่นราคาเพิ่มไม่ได้'; end if;
  if v_t.awarded_bid_id is not null then raise exception 'ประกาศผลผู้ชนะแล้ว'; end if;
  if v_t.cancelled_at is not null then raise exception 'ประกาศนี้ถูกยกเลิกแล้ว'; end if;

  select * into v_bid from public.bids where tender_id = p_tender and supplier_id = v_supplier;
  v_is_new := v_bid.id is null;
  v_old_total := v_bid.total;

  -- ทุกรายการต้องมีราคา
  select count(*) into v_missing
  from public.tender_items i
  where i.tender_id = p_tender
    and not exists (
      select 1 from jsonb_array_elements(p_lines) l
      where (l->>'item_id')::uuid = i.id and (l->>'unit_price')::numeric > 0
    );
  if v_missing > 0 then raise exception 'ยังกรอกราคาไม่ครบ เหลือ % รายการ', v_missing; end if;

  -- ไม่บังคับเอกสารตอนหยอดราคา ทั้งงานปิดและเปิด — ส่งผ่าน attach_bid_files()
  -- ภายใน 3 วันหลังปิดรับราคา (ดู DOCS_GRACE_DAYS ฝั่ง frontend)

  -- ยอดรวมคำนวณจาก qty ในฐานข้อมูล ไม่รับยอดจาก client
  select sum(i.qty * (l->>'unit_price')::numeric) into v_total
  from public.tender_items i
  join jsonb_array_elements(p_lines) l on (l->>'item_id')::uuid = i.id
  where i.tender_id = p_tender;

  if v_is_new then
    insert into public.bids (tender_id, supplier_id, total, created_by)
    values (p_tender, v_supplier, v_total, auth.uid())
    returning * into v_bid;
  else
    update public.bids
       set total = v_total, version = version + 1, submitted_at = now()
     where id = v_bid.id
    returning * into v_bid;
    delete from public.bid_lines where bid_id = v_bid.id;
    -- ลบไฟล์เดิมเฉพาะเมื่อส่งชุดใหม่มาแทน (หยอดราคาเปล่าๆ จะไม่ล้างเอกสารที่แนบไว้)
    if jsonb_array_length(coalesce(p_files,'[]'::jsonb)) > 0 then
      delete from public.bid_files where bid_id = v_bid.id;
    end if;
  end if;

  -- หมายเหตุเก็บแยกตาราง เพราะงานเปิดราคาให้ผู้ขายอ่านแถวใบเสนอราคาของคู่แข่งได้
  -- ถ้าเก็บไว้ใน bids คู่แข่งจะอ่านข้อความที่มักมีชื่อบริษัท/ผู้ติดต่อได้ผ่าน API
  insert into public.bid_notes (bid_id, note)
  values (v_bid.id, nullif(btrim(p_note), ''))
  on conflict (bid_id) do update set note = excluded.note;

  insert into public.bid_lines (bid_id, item_id, unit_price)
  select v_bid.id, (l->>'item_id')::uuid, (l->>'unit_price')::numeric
  from jsonb_array_elements(p_lines) l;

  insert into public.bid_files (bid_id, file_name, file_path, size_bytes)
  select v_bid.id, f->>'file_name', f->>'file_path', nullif(f->>'size_bytes','')::bigint
  from jsonb_array_elements(coalesce(p_files,'[]'::jsonb)) f;

  -- งานปิดราคา: ข้อความห้ามมีตัวเลข และซ่อนจากผู้ขายรายอื่น
  insert into public.tender_events (tender_id, actor_id, kind, message, buyer_only)
  select p_tender, auth.uid(),
         case when v_is_new then 'bid' else 'rebid' end,
         case when v_t.type = 'open'
              then s.name || (case when v_is_new then ' ยื่นราคา ' else ' ปรับราคาเป็น ' end)
                   || '฿' || to_char(v_total,'FM999,999,999')
              else s.name || (case when v_is_new then ' ยื่นใบเสนอราคา' else ' ปรับราคาใหม่' end)
                   || ' (ราคาปิดผนึกไว้จนเปิดซอง)'
         end,
         -- ปิดจากผู้ขายทุกกรณี ไม่ว่างานเปิดหรือปิดราคา
         -- กระดานราคาสดปิดชื่อคู่แข่งเป็น "ผู้เสนอราคา A/B/C" อยู่แล้ว
         -- ถ้าปล่อยให้ความเคลื่อนไหวโชว์ชื่อบริษัทจริงคู่กับราคา ก็เท่ากับเฉลยว่าใครเป็นใคร
         true
  from public.suppliers s where s.id = v_supplier;

  -- ---------- ต่อเวลาอัตโนมัติ ----------
  -- นับเฉพาะใบแรกหรือราคาที่ "ลดลง" จากของตัวเอง กดซ้ำราคาเดิม/ขึ้นราคาเพื่อยื้อเวลาไม่ได้
  -- ตั้งใจไม่เทียบกับราคาของรายอื่น เพราะงานปิดราคาจะเผลอบอกว่าใบไหนแซงขึ้นนำ
  -- ถึงเพดานแล้ว (หรือตั้งเวลาปิดไว้เกินเพดานตั้งแต่แรก) = ปิดตามเวลาที่ตั้งไว้ ไม่ต่ออีก
  if v_t.closes_at - now() <= c_window and v_t.closes_at < v_t.opens_at + c_max
     and (v_is_new or v_total < v_old_total) then
    v_new_close := least(v_t.closes_at + c_extend, v_t.opens_at + c_max);
    update public.tenders set closes_at = v_new_close where id = p_tender;

    select count(*) + 1 into v_round
    from public.tender_events where tender_id = p_tender and kind = 'extend';

    -- ทุกรายเห็นบรรทัดนี้ จึงห้ามมีชื่อบริษัท ราคา หรือ actor_id ของผู้ที่ทำให้ต่อเวลา
    insert into public.tender_events (tender_id, actor_id, kind, message, buyer_only)
    values (p_tender, null, 'extend',
            'ต่อเวลาอัตโนมัติ (ครั้งที่ ' || v_round
            || ') มีการเสนอราคาในนาทีสุดท้าย — ปิดรับใหม่ '
            || to_char(v_new_close at time zone 'Asia/Bangkok','DD Mon YY HH24:MI:SS')
            || case when v_new_close >= v_t.opens_at + c_max then ' (รอบสุดท้าย)' else '' end, false);
  end if;

  return v_bid.id;
end $$;

-- ---------- ตรวจผล: ต้องได้ true ----------
select pg_get_functiondef(p.oid) like '%v_t.opens_at + c_max%' as "จำกัด 60 นาทีแล้ว"
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'submit_bid';
