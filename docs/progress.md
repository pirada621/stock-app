# ความคืบหน้า StockApp

อัปเดตล่าสุด 2026-12-10 รายการติ๊กทั้งหมดอยู่ใน [spec.md](spec.md)

## สถานะ

| Phase | สถานะ |
|---|---|
| 1–2 พื้นฐานและฟีเจอร์หลัก | เสร็จ |
| 3 Agentic Quality | เหลือ MCP |
| 4 Team และ Container | เสร็จ |
| 5 Production | ยังไม่เสร็จ (พักไว้) มี `setup-vps.sh` และ `/api/health` |
| 6 ปรับยอดและรับคืน | เสร็จ |
| 7 ประวัติและอีเมล | โค้ดเสร็จ เหลือตั้งค่า SMTP จริง |
| 8 สแกน QR และ CSV | โค้ดเสร็จ เหลือลองสแกนด้วยมือถือจริง |

งานหลักอยู่บน branch `phase-2-core-features` (default branch) CI สร้าง image ไปที่ ghcr.io จาก branch นี้

**ยังไม่ได้รวม:** งานรอบคุณภาพอยู่บน branch `fix/session-revoke-and-import` ยังไม่ได้เปิด PR (ยกเลิก session เมื่อตั้งรหัสผ่านใหม่, ตรวจบาร์โค้ดและหัวตาราง CSV, เทสต์เพิ่ม, ปรับ README และ spec)

## ที่เหลือ

1. **MCP:** รัน `prisma/mcp-readonly-role.sql`, ตั้ง `MCP_DATABASE_URL` และ `GITHUB_TOKEN` แล้วใช้ค่าจาก `.mcp.json.example` (ดู README)
2. **อีเมล:** ใส่ค่า `SMTP_*` แล้วลองส่งจริง ทั้งแจ้งเตือนใกล้หมดและลืมรหัสผ่าน
3. **กล้องมือถือ:** ลองสแกนบนมือถือจริง ต้องเปิดผ่าน HTTPS จึงทำได้หลัง deploy
4. **Phase 5:** รันและตรวจ `setup-vps.sh` บน server, Nginx + HTTPS, CD, backup และทดลอง restore, แจ้งเตือนเมื่อระบบล่ม

## ปัญหาที่พบจากการรีวิว ยังไม่ได้แก้

- รับเข้าแล้วมีการเบิกตามทันที อีเมลใกล้หมดอาจไม่ถูกส่ง (`lib/low-stock-alert.ts`)
- ข้อสงสัย ยังไม่ได้ลอง: นำเข้า CSV ราว 350 KB ขึ้นไปอาจเกินเพดานคำขอตอนยืนยัน (`app/products/import/actions.ts`)
- หน้ารับคืนดูเฉพาะการเบิก 200 รายการล่าสุด (`lib/returns.ts`)
- ก่อน deploy: ตัดสินว่าจะยังเปิดให้สมัครสมาชิกได้ทุกคนหรือไม่

## กลับมาทำต่อ

```bash
git switch fix/session-revoke-and-import
git pull
pnpm install
pnpm db:start
pnpm prisma migrate deploy
pnpm prisma generate
pnpm dev
```

จากนั้นรัน `/check` ใน Claude Code เพื่อยืนยันว่ายังผ่านก่อนแก้อะไร

## สิ่งที่ควรรู้

- ห้ามอัปเป็น Prisma 8 และ `@zxing/*` ถูกตรึงไว้ที่รุ่นที่รันบน Node 22 ได้
- อีเมลใกล้หมดส่งเฉพาะตอนเบิกหรือปรับยอดลด
- การนำเข้า CSV สร้างสินค้าใหม่เท่านั้น ไฟล์ที่มีคอลัมน์ SKU ถูกปฏิเสธ
