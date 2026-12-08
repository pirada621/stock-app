# ความคืบหน้า StockApp

พักโปรเจกต์เมื่อ 2026-12-09 รายการติ๊กทั้งหมดอยู่ใน [spec.md](spec.md)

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

งานทั้งหมดอยู่บน branch `phase-2-core-features` (default branch) CI สร้าง image ไปที่ ghcr.io จาก branch นี้

## ที่เหลือ

1. **MCP:** รัน `prisma/mcp-readonly-role.sql`, ตั้ง `MCP_DATABASE_URL` และ `GITHUB_TOKEN` แล้วใช้ค่าจาก `.mcp.json.example` (ดู README)
2. **อีเมล:** ใส่ค่า `SMTP_*` แล้วลองส่งจริง ทั้งแจ้งเตือนใกล้หมดและลืมรหัสผ่าน
3. **กล้องมือถือ:** ลองสแกนบนมือถือจริง ต้องเปิดผ่าน HTTPS จึงทำได้หลัง deploy
4. **Phase 5:** รันและตรวจ `setup-vps.sh` บน server, Nginx + HTTPS, CD, backup และทดลอง restore, แจ้งเตือนเมื่อระบบล่ม

## กลับมาทำต่อ

```bash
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
