-- ============================================================================
-- ผู้ขายต้องไม่รู้ว่าคู่แข่งเป็นใคร — ปิดช่องที่ชื่อบริษัทหลุดได้ผ่าน API
--
-- กระดานราคาปิดชื่อเป็น "ผู้เสนอราคา A/B/C" และตาราง suppliers อ่านได้เฉพาะของตัวเอง
-- แต่ในงาน "เปิดราคา" ผู้ขายอ่านแถวใบเสนอราคาของคู่แข่งได้ (เพื่อเห็นราคา)
-- และกฎเดิมพาข้อมูลที่ระบุตัวตนติดไปด้วย 3 ทาง:
--
--   1) ชื่อไฟล์แนบ (bid_files.file_name) เช่น "ใบเสนอราคา_บริษัท xxx จำกัด.pdf"
--   2) ตัวไฟล์ใน Storage — โหลดใบเสนอราคาฉบับเต็มของคู่แข่งได้ (หัวจดหมาย ลายเซ็น)
--   3) หมายเหตุ (bids.note) — ข้อความอิสระ มักมีชื่อผู้ติดต่อ/บริษัท
--
-- หน้าเว็บไม่ได้แสดงสามอย่างนี้ให้ผู้ขาย แต่เปิด DevTools ก็เห็นใน response
-- ไฟล์นี้ปิดที่ฐานข้อมูล: ไฟล์และหมายเหตุของใบเสนอราคา = เจ้าของใบ + ฝ่ายจัดซื้อเท่านั้น
-- ผู้ขายยังเห็นราคาของคู่แข่งในงานเปิดราคาตามเดิม
--
-- รันซ้ำได้ ไม่ลบข้อมูล (หมายเหตุเดิมถูกย้ายไปตารางใหม่ก่อนล้างคอลัมน์เก่า)
--   cat ~/Desktop/supplier-bidding/app/supabase/21_hide_rival_identity.sql | pbcopy
-- ============================================================================

-- ---------- 1) หมายเหตุ: ย้ายไปตารางที่ RLS กันคู่แข่งได้ ----------
create table if not exists public.bid_notes (
  bid_id uuid primary key references public.bids(id) on delete cascade,
  note   text
);

insert into public.bid_notes (bid_id, note)
select id, note from public.bids where note is not null and btrim(note) <> ''
on conflict (bid_id) do update set note = excluded.note;

-- ล้างคอลัมน์เก่าทิ้ง (ไม่ลบคอลัมน์ เพื่อให้หน้าเว็บรุ่นเก่ายังโหลดได้ระหว่างรอ build)
update public.bids set note = null where note is not null;

alter table public.bid_notes enable row level security;
drop policy if exists bidnotes_read on public.bid_notes;
create policy bidnotes_read on public.bid_notes
  for select using (exists (
    select 1 from public.bids b
    where b.id = bid_id and (b.supplier_id = public.my_supplier_id() or public.is_buyer())
  ));
revoke insert, update, delete on public.bid_notes from anon, authenticated;

-- ---------- 2) ชื่อไฟล์แนบ: เจ้าของใบ + ฝ่ายจัดซื้อ ----------
drop policy if exists bidfiles_read on public.bid_files;
create policy bidfiles_read on public.bid_files
  for select using (exists (
    select 1 from public.bids b
    where b.id = bid_id and (b.supplier_id = public.my_supplier_id() or public.is_buyer())
  ));

-- ---------- 3) ตัวไฟล์ใน Storage: ผู้ขายโหลดได้เฉพาะโฟลเดอร์ของตัวเอง ----------
drop policy if exists "bid files read" on storage.objects;
create policy "bid files read" on storage.objects for select
using (
  bucket_id = 'bid-files'
  and (
    public.try_uuid((storage.foldername(name))[2]) = public.my_supplier_id()
    or (
      public.is_buyer()
      and public.can_see_prices(public.try_uuid((storage.foldername(name))[1]))
      and public.can_see_tender(public.try_uuid((storage.foldername(name))[1]))
    )
  )
);

-- ---------- 4) ยื่นราคา: เขียนหมายเหตุลงตารางใหม่ ----------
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
begin
  if v_supplier is null then
    raise exception 'บัญชีนี้ไม่ใช่ผู้ขาย จึงยื่นราคาไม่ได้';
  end if;
  if public.must_change_password() then
    raise exception 'กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน เพื่อไม่ให้ผู้อื่นยื่นราคาในนามบริษัทของท่านได้';
  end if;

  select * into v_t from public.tenders where id = p_tender;
  if v_t.id is null then raise exception 'ไม่พบประกาศนี้'; end if;
  if not public.is_invited(p_tender) then
    raise exception 'บริษัทของท่านไม่ได้รับเชิญในงานนี้';
  end if;
  if now() < v_t.opens_at then raise exception 'ยังไม่ถึงเวลาเปิดรับราคา'; end if;
  if now() > v_t.closes_at then raise exception 'ปิดรับราคาแล้ว (%)', to_char(v_t.closes_at,'DD Mon YY HH24:MI'); end if;
  if v_t.awarded_bid_id is not null then raise exception 'ประกาศผลผู้ชนะแล้ว'; end if;
  if v_t.cancelled_at is not null then raise exception 'ประกาศนี้ถูกยกเลิกแล้ว'; end if;

  select * into v_bid from public.bids where tender_id = p_tender and supplier_id = v_supplier;
  v_is_new := v_bid.id is null;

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

  return v_bid.id;
end $$;

-- ---------- ตรวจผล: ต้องได้ 0 ทุกคอลัมน์ ----------
select
  (select count(*) from public.bids where note is not null)                         as "หมายเหตุที่ยังค้างใน bids",
  (select count(*) from pg_policies where policyname = 'bidfiles_read'
     and qual not like '%is_buyer%')                                                as "กฎไฟล์แนบที่ยังเปิดให้คู่แข่ง",
  (select count(*) from pg_policies where schemaname = 'storage' and policyname = 'bid files read'
     and qual not like '%is_buyer%')                                                as "กฎ Storage ที่ยังเปิดให้คู่แข่ง";
