-- ============================================================================
-- สำรองข้อมูลเป็นไฟล์ลงเครื่อง — ไม่ต้องลงโปรแกรมอะไร ไม่ต้องใช้รหัสฐานข้อมูล
--
--   1) cat ~/Desktop/supplier-bidding/app/supabase/backup_export.sql | pbcopy
--   2) Supabase → SQL Editor → New query → วาง → Run (อ่านอย่างเดียว ไม่แก้ข้อมูล)
--   3) ปุ่ม Export (มุมขวาของตารางผล) → Download CSV
--   4) ย้ายไฟล์ไปเก็บที่ app/backups/ (ไม่เข้า git) และเก็บสำเนาไว้ใน OneDrive ด้วย
--
-- ได้ 1 แถวต่อ 1 ตาราง: ชื่อตาราง + ข้อมูลทั้งหมดเป็น JSON
-- บัญชีผู้ใช้ (auth.users) เก็บแค่ id / อีเมล / วันที่ — ไม่เอารหัสผ่านที่เข้ารหัสออกมาไว้ในไฟล์
-- ไฟล์แนบใน Storage เก็บแค่รายชื่อไฟล์ ตัวไฟล์ต้องดาวน์โหลดจาก Storage แยก
--
-- ถ้าจะรัน SQL ที่แก้ข้อมูล (ไฟล์ 22 ขึ้นไป) ให้สำรองในฐานข้อมูลด้วยอีกชั้น เช่น
--   create schema backup_YYYYMMDD;  แล้ว  create table backup_YYYYMMDD.<ตาราง> as table public.<ตาราง>;
-- (ทำแล้วครั้งหนึ่งก่อนรัน 21 → schema backup_20261216 ลบได้เมื่อมั่นใจแล้ว:
--   drop schema backup_20261216 cascade;)
-- ============================================================================

create or replace function pg_temp.dump_table(s text, t text) returns json language plpgsql as $f$
declare j json;
begin
  execute format('select coalesce(json_agg(x), ''[]''::json) from %I.%I x', s, t) into j;
  return j;
end $f$;

select 'public.' || table_name as "table", pg_temp.dump_table('public', table_name)::text as "rows_json"
from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'
union all
select 'auth.users', coalesce(json_agg(json_build_object('id', id, 'email', email, 'created_at', created_at,
       'last_sign_in_at', last_sign_in_at, 'user_metadata', raw_user_meta_data)), '[]')::text from auth.users
union all
select 'storage.objects', coalesce(json_agg(json_build_object('bucket', bucket_id, 'name', name, 'created_at', created_at)), '[]')::text from storage.objects
order by 1;
