-- role อ่านอย่างเดียวสำหรับ PostgreSQL MCP
-- รันด้วยบัญชีผู้ดูแล หลัง migrate แล้ว บนฐานข้อมูลของแอป (รันครั้งเดียว):
--   psql "<connection string ของผู้ดูแล>" -v ON_ERROR_STOP=1 -f prisma/mcp-readonly-role.sql
-- จากนั้นตั้งรหัสผ่านใน psql ด้วย \password stockapp_readonly (ห้ามเขียนรหัสผ่านในไฟล์นี้)

BEGIN;

CREATE ROLE stockapp_readonly
  WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;

-- ชั้นเสริมเท่านั้น session เปลี่ยนค่านี้เองได้ สิทธิ์จริงอยู่ที่ GRANT ข้างล่าง
ALTER ROLE stockapp_readonly SET default_transaction_read_only = on;
ALTER ROLE stockapp_readonly SET statement_timeout = '10s';

GRANT USAGE ON SCHEMA public TO stockapp_readonly;

-- ให้เฉพาะตารางสต็อก ไม่ให้ตาราง auth (user, session, account, verification)
-- เพราะมี password hash และ session token
GRANT SELECT ON "Product", "StockTransaction" TO stockapp_readonly;

COMMIT;
