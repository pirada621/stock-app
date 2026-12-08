# StockApp

ระบบคลังสินค้าเบิกจ่าย คลังเดียว หน้าจอภาษาไทย รองรับมือถือ
ข้อกำหนดอยู่ใน [docs/spec.md](docs/spec.md) วิธีร่วมพัฒนาอยู่ใน [CONTRIBUTING.md](CONTRIBUTING.md)

## เริ่มต้น

ต้องมี Node.js 22 และ pnpm

```bash
pnpm install
cp .env.example .env        # แล้วใส่ค่าจริง
pnpm db:start               # ฐานข้อมูลจำลอง (prisma dev)
pnpm prisma migrate deploy
pnpm prisma generate
pnpm db:seed                # ลบข้อมูลทั้งหมด แล้วใส่ข้อมูลตัวอย่าง
pnpm dev
```

เปิด http://localhost:3000 แล้วสมัครสมาชิก

## รันด้วย Docker Compose

ใส่ `BETTER_AUTH_SECRET` และ `POSTGRES_PASSWORD` ใน `.env` แล้วรัน

```bash
docker compose up -d --build --wait app
```

service `migrate` รัน migration และใส่ข้อมูลตัวอย่างเฉพาะตอนที่ยังไม่มีสินค้า
แอปเปิดที่ http://127.0.0.1:3000

## อีเมล

ใส่ค่า `SMTP_*` ใน `.env` เพื่อส่งอีเมลแจ้งเตือนสินค้าใกล้หมดและลิงก์ตั้งรหัสผ่านใหม่
ถ้าไม่ใส่ ระบบจะไม่ส่งอีเมล และตอนพัฒนาจะแสดงลิงก์ตั้งรหัสผ่านใน console

## MCP สำหรับ Claude Code (ไม่บังคับ)

1. สร้างบัญชีฐานข้อมูลแบบอ่านอย่างเดียวด้วย [prisma/mcp-readonly-role.sql](prisma/mcp-readonly-role.sql)
2. ตั้งตัวแปรแวดล้อม `MCP_DATABASE_URL` (connection string ของ `stockapp_readonly`) และ `GITHUB_TOKEN`
3. คัดลอก `.mcp.json.example` เป็น `.mcp.json` (ตัวอย่างเป็นของ Windows ระบบอื่นให้ใช้ `"command": "npx"`)
4. เปิด Claude Code ใหม่แล้วตรวจด้วย `/mcp`
