-- ============================================================================
-- อนุมัติผู้ชนะได้หลังปิดรับราคาเท่านั้น
--
-- ปัญหา: งานเปิดราคา ฝ่ายจัดซื้อกด "อนุมัติผู้ชนะ" ระหว่างประมูลได้ และงานจบทันที
-- แก้: award_bid() ตรวจเวลาปิดรับก่อน รวมเวลาที่ถูกต่ออัตโนมัติ (22_auto_extend.sql)
--
-- รันซ้ำได้ ไม่ลบข้อมูล · ย้อนกลับ: รัน award_bid ของ 20_hide_bid_events.sql
--   cat ~/Desktop/supplier-bidding/app/supabase/23_award_after_close.sql | pbcopy
-- ============================================================================

create or replace function public.award_bid(p_bid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_b public.bids; v_t public.tenders;
begin
  if not public.is_buyer() then raise exception 'เฉพาะฝ่ายจัดซื้อเท่านั้น'; end if;
  select * into v_b from public.bids where id = p_bid;
  if v_b.id is null then raise exception 'ไม่พบใบเสนอราคานี้'; end if;
  -- ล็อกแถว: ถ้ามีราคานาทีสุดท้ายกำลังบันทึกอยู่ ต้องรอให้รู้ก่อนว่าเวลาถูกต่อหรือไม่
  select * into v_t from public.tenders where id = v_b.tender_id for update;
  if v_t.awarded_bid_id is not null then raise exception 'ประกาศผู้ชนะไปแล้ว'; end if;
  if now() <= v_t.closes_at then
    raise exception 'อนุมัติผู้ชนะได้หลังเวลาปิดรับเท่านั้น (ปิดรับ %)', to_char(v_t.closes_at at time zone 'Asia/Bangkok','DD Mon YY HH24:MI');
  end if;
  if not public.can_see_prices(v_t.id) then
    raise exception 'ต้องเปิดซองก่อนจึงจะประกาศผู้ชนะได้';
  end if;
  -- อ่านใบซ้ำหลังได้ล็อก ราคาในประวัติจะได้เป็นราคาสุดท้ายจริง
  select * into v_b from public.bids where id = p_bid;

  update public.tenders
     set awarded_bid_id = p_bid, awarded_at = now(), awarded_by = auth.uid()
   where id = v_t.id;

  insert into public.tender_events (tender_id, actor_id, kind, message, buyer_only)
  select v_t.id, auth.uid(), 'award',
         'ประกาศผู้ชนะ ' || v_t.code || ': ' || s.name || ' ที่ ฿' || to_char(v_b.total,'FM999,999,999'),
         true          -- เฉลยชื่อผู้ชนะพร้อมราคา ให้เห็นเฉพาะฝ่ายจัดซื้อ
  from public.suppliers s where s.id = v_b.supplier_id;
end $$;

-- ---------- ตรวจผล: ต้องได้ true ----------
select pg_get_functiondef(p.oid) like '%for update%' and pg_get_functiondef(p.oid) like '%now() <= v_t.closes_at%' as "ล็อกอนุมัติแล้ว"
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'award_bid';
