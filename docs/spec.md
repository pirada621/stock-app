# StockApp: Specification

ระบบคลังสินค้าเบิกจ่าย | ปรับปรุงล่าสุด 2026-12-09

> **ลำดับการทำ:** Phase 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8
> Phase 1–5 คือแผนหลัก ระบบ Auth (Phase 2) ต้องเสร็จก่อน deploy ส่วน Phase 6–8 ทำต่อหลังขึ้น production

## 1. ภาพรวมระบบ (System Overview)

### เป้าหมาย
รู้ยอดสต็อกจริง เบิกจ่ายโดยไม่เกินจำนวนที่มี และรู้ว่าสินค้าใดใกล้หมด

### ขอบเขต
- คลังเดียว
- หน้าจอภาษาไทย รองรับมือถือ
- เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน (Better Auth): สมัครสมาชิก เข้าสู่ระบบ ลืมรหัสผ่าน และตั้งรหัสผ่านใหม่
- ติดตั้งบน Cloud (ตามแผน Phase 5 คือ VPS Ubuntu)

### ผู้ใช้
ทุกคนสมัครสมาชิกเองได้ ผู้ใช้ที่เข้าสู่ระบบแล้วทำได้ทุกงานเท่ากัน ไม่แยกบทบาทหรือสิทธิ์

### Tech Stack
- Next.js 16 (App Router) + TypeScript
- Prisma + PostgreSQL
- Tailwind CSS v4 + shadcn/ui
- Better Auth
- pnpm

### นอกขอบเขต v1
บทบาทและสิทธิ์ (roles/permissions), แผนก, หน้าจัดการผู้ใช้, ใบเบิกแบบมีการอนุมัติและการจองสต็อก, พิมพ์ใบเบิก, หลายคลังและการโอนย้าย, ต้นทุนเฉลี่ยและมูลค่าสต็อก, ผู้ขายและใบสั่งซื้อ, lot และวันหมดอายุ, ทยอยจ่ายหลายครั้ง, แจ้งเตือนทาง LINE

## 2. Data Model

### Product
| Field | Type | ข้อกำหนด |
|---|---|---|
| id | String (cuid) | primary key |
| sku | String | unique, ระบบสร้างให้ (`SKU-1001`, `SKU-1002`, …), แก้ไม่ได้ |
| name | String | ต้องมี |
| category | String | ต้องมี |
| unit | String | หน่วยนับ ต้องมี |
| quantity | Int | ยอดคงเหลือ, default 0, ต้อง ≥ 0 |
| reorderPoint | Int | จุดเตือนใกล้หมด, default 0, ต้อง ≥ 0 |
| price | Decimal(12,2) | ราคาต่อหน่วย, ต้อง ≥ 0 |
| createdAt | DateTime | default now() |
| updatedAt | DateTime | อัปเดตอัตโนมัติ |

### StockTransaction
| Field | Type | ข้อกำหนด |
|---|---|---|
| id | String (cuid) | primary key |
| productId | String | foreign key → Product.id, ห้ามลบ Product ที่มีรายการ (Restrict) |
| type | TransactionType | `IN` หรือ `OUT` |
| quantity | Int | ต้อง > 0 |
| note | String? | ไม่บังคับ |
| createdAt | DateTime | default now() |

```prisma
enum TransactionType {
  IN
  OUT
}
```

ความสัมพันธ์: `Product` 1 ─ N `StockTransaction`

### กฎความถูกต้อง
- `Product.quantity` เปลี่ยนได้ผ่าน Stock In / Stock Out และการปรับยอด/รับคืน (F7) เท่านั้น ฟอร์มแก้ไขสินค้าแก้ยอดไม่ได้
- การบันทึกรายการและการแก้ยอดอยู่ใน `prisma.$transaction` เดียวกัน
- Stock Out ใช้ conditional update (`quantity >= จำนวนที่เบิก`) เพื่อกันสองคนเบิกพร้อมกันจนยอดติดลบ การอ่านยอดมาเช็คก่อนแล้วค่อยเขียนไม่พอ แม้อยู่ใน transaction
- เพิ่ม CHECK constraint `quantity >= 0` ใน migration SQL
- `StockTransaction` เพิ่มได้อย่างเดียว แก้และลบไม่ได้

### ส่วนขยายของ Data Model
Model ข้างบนใช้ใน Phase 1 จากนั้นเพิ่มด้วย migration ตามตาราง

| Phase | สิ่งที่เพิ่ม |
|---|---|
| 2 (Auth) | ตาราง `User`, `Session`, `Account`, `Verification` ของ Better Auth และ `StockTransaction.userId` (ว่างได้สำหรับรายการเก่า) |
| 6 | เพิ่มค่า `ADJUST_IN`, `ADJUST_OUT`, `RETURN` ใน `TransactionType` และ `StockTransaction.returnOfId?` (รายการเบิกที่รับคืน) |
| 7 | `Product.lowStockNotifiedAt?` |
| 8 | `Product.barcode?` (unique) |

## 3. ฟีเจอร์และ Acceptance Criteria

### 3.1 ฟีเจอร์ในแผน (Phase 2)

#### F1. จัดการสินค้า (CRUD)
- [x] สร้างสินค้าด้วย name, category, unit, reorderPoint, price แล้วระบบสร้าง SKU ที่ไม่ซ้ำให้
- [x] สินค้าใหม่มียอดคงเหลือ 0
- [x] ดูรายการและรายละเอียดสินค้าได้ ค้นหาด้วยชื่อหรือ SKU ได้
- [x] แก้ไขข้อมูลได้ ยกเว้น SKU และยอดคงเหลือ
- [x] ลบสินค้าที่ไม่มีรายการเคลื่อนไหวได้ โดยมีหน้าต่างยืนยัน
- [x] ลบสินค้าที่มีรายการแล้วไม่ได้ และแสดงข้อความบอกเหตุผล
- [x] ข้อมูลไม่ครบหรือค่าติดลบ ถูกปฏิเสธพร้อมข้อความภาษาไทย

#### F2. รับสินค้าเข้า (Stock In)
- [x] เลือกสินค้า กรอกจำนวนเต็มมากกว่า 0 และหมายเหตุ (ไม่บังคับ)
- [x] ยอดคงเหลือเพิ่มตามจำนวน และมีรายการประเภท `IN`
- [x] ไม่ต้องกรอกผู้ขาย ราคา หรือ lot

#### F3. เบิกจ่าย (Stock Out)
- [x] เบิกไม่เกินยอดคงเหลือได้ ยอดลดและมีรายการประเภท `OUT`
- [x] เบิกเกินยอดถูกปฏิเสธ แสดงยอดที่มี และไม่มีข้อมูลใดเปลี่ยน
- [x] สองคำขอเบิกของชิ้นสุดท้ายพร้อมกัน สำเร็จเพียงคำขอเดียว
- [x] จำนวน 0 ติดลบ หรือทศนิยม ถูกปฏิเสธ

#### F4. Dashboard และแจ้งเตือนในแอป
- [x] แสดงจำนวนรายการสินค้า จำนวนสินค้าใกล้หมด และความเคลื่อนไหวล่าสุด
- [x] สินค้าที่ `quantity <= reorderPoint` อยู่ในรายการใกล้หมด
- [x] หลังรับเข้าจนยอดเกินจุดเตือน สินค้าหายจากรายการใกล้หมด
- [x] ใช้งานบนจอมือถือได้

#### F5. ระบบ Auth (Better Auth)
- [x] สมัครสมาชิก เข้าสู่ระบบ และออกจากระบบด้วยอีเมลและรหัสผ่านได้
- [x] ขอลิงก์ลืมรหัสผ่าน แล้วตั้งรหัสผ่านใหม่จากลิงก์ได้ (ตอนพัฒนาแสดงลิงก์ใน console)
- [x] ยังไม่เข้าสู่ระบบแล้วเปิดหน้าใดก็ตาม (ยกเว้นหน้า auth) ถูกส่งไปหน้า login
- [x] server action ที่เรียกโดยไม่มี session ถูกปฏิเสธ และไม่มีข้อมูลเปลี่ยน

#### F14. รายงาน ผู้ใช้งาน และตั้งค่า
- [x] รายงานแสดงยอดรับเข้า เบิก และคงเหลือรายสินค้า ย้อนหลัง 7, 30 หรือ 90 วัน
- [x] ดูรายชื่อผู้ใช้ในระบบได้ (ดูอย่างเดียว)
- [x] แก้ชื่อและเปลี่ยนรหัสผ่านของตัวเองได้
- [x] มีลิงก์ในแถบเมนู และสามหน้านี้ตรวจ session จริงก่อนแสดงข้อมูล

### 3.2 ฟีเจอร์ส่วนขยาย (Phase 6–8)

#### F7. ปรับยอดและรับคืน [Phase 6]
- [x] ปรับยอด +/− ต้องระบุเหตุผล และยอดไม่ติดลบ
- [x] รับคืนอ้างรายการเบิกเดิม ไม่เกินจำนวนที่เบิกลบที่คืนแล้ว
- [x] รายการเดิมแก้และลบไม่ได้

#### F8. ประวัติความเคลื่อนไหวสต็อก [Phase 7]
- [x] กรองตามสินค้า ประเภท และช่วงวันที่ได้
- [x] แสดงผู้ทำรายการและเวลา

#### F9. แจ้งเตือนทางอีเมล [Phase 7]
- [x] ส่งถึงผู้ใช้ทุกคนครั้งเดียวเมื่อยอดข้ามจุดเตือน
- [x] อีเมลส่งไม่สำเร็จ ต้องไม่ทำให้รายการสต็อกล้ม

#### F10. สแกนบาร์โค้ด/QR [Phase 8]
- [ ] สแกนด้วยกล้องมือถือหรือเครื่องสแกน USB เพื่อเลือกสินค้าได้
- [x] พิมพ์ป้าย QR ของ SKU ได้

#### F12. Export CSV/Excel [Phase 8]
- [x] Export ยอดคงเหลือและประวัติเป็น CSV (UTF-8 BOM) เปิดใน Excel อ่านภาษาไทยได้

#### F13. นำเข้าสินค้าจาก CSV [Phase 8]
- [x] แสดง preview และแจ้งแถวที่ผิดก่อนบันทึก
- [x] มีแถวผิดแม้แถวเดียว ไม่บันทึกทั้งไฟล์
- [x] ยอดตั้งต้นถูกบันทึกเป็นรายการรับเข้า

## 4. แผนการพัฒนา

### Phase 1 — Foundation (วันที่ 1)
- [x] ตั้งโปรเจกต์ Next.js 16 (App Router) + TypeScript
  - [x] สร้างโปรเจกต์ด้วย pnpm
  - [x] ตั้งค่า Tailwind CSS v4 และ shadcn/ui
- [x] Prisma schema (Product, StockTransaction, enum TransactionType{IN,OUT})
  - [x] นิยาม model และ enum ตามหัวข้อ 2
  - [x] ตั้ง unique ที่ sku และ index ที่ productId
- [x] เชื่อมต่อ PostgreSQL + รัน migration ครั้งแรก
  - [x] ตั้ง `DATABASE_URL` ใน `.env` และมี `.env.example`
  - [x] รัน migration พร้อม CHECK constraint
- [x] Seed ข้อมูลตัวอย่าง SKU-1001 ถึง SKU-1007
  - [x] เขียน `prisma/seed.ts` ให้รันซ้ำได้
  - [x] มีสินค้าใกล้หมดอย่างน้อย 1 รายการ
- [x] วาง CLAUDE.md สมองของโปรเจกต์
  - [x] ระบุ stack คำสั่ง โครงสร้างโฟลเดอร์ และกฎความถูกต้องของสต็อก

### Phase 2 — Core Features (วันที่ 2)
- [x] CRUD สินค้าครบวงจร (Create/Read/Update/Delete)
  - [x] หน้ารายการ สร้าง แก้ไข และยืนยันการลบ
  - [x] Validate ฝั่ง server
- [x] Stock In / Stock Out พร้อมกันเบิกเกินด้วย prisma.$transaction
  - [x] ฟอร์มรับเข้าและเบิกจ่าย
  - [x] Conditional update กันยอดติดลบ
  - [x] เทสต์เบิกเกินและเบิกพร้อมกัน
- [x] Dashboard + แจ้งเตือนสินค้าใกล้หมด
  - [x] การ์ดสรุปและความเคลื่อนไหวล่าสุด
  - [x] รายการสินค้าใกล้หมด
- [x] ระบบ Auth (Better Auth): login/register/forgot-password/reset-password + guard ทุกหน้าด้วย proxy (Next.js 16)
  - [x] ติดตั้ง Better Auth ตั้งค่า env และเพิ่ม migration
  - [x] หน้า login, register, forgot-password, reset-password (ภาษาไทย)
  - [x] ปุ่มออกจากระบบ
  - [x] `proxy.ts` guard ทุกหน้า ยกเว้นหน้า auth
  - [x] ตรวจ session ในทุก server action และจุดอ่านข้อมูล (proxy อย่างเดียวไม่พอ)
  - [x] บันทึกผู้ทำรายการใน `StockTransaction`
  - [x] เทสต์ว่าคำขอที่ไม่มี session ถูกปฏิเสธ
- [x] หน้ารายงาน ผู้ใช้งาน และตั้งค่า (F14)
  - [x] หน้า `/reports`, `/users`, `/settings` และลิงก์ในเมนู
- [x] Custom Slash Commands สำหรับงานที่ทำบ่อย
  - [x] เลือกงานที่ทำบ่อย และสร้างคำสั่งใน `.claude/commands/`

### Phase 3 — Agentic Quality (วันที่ 3)
- [x] Sub-agents: code-reviewer, test-writer, security-auditor
  - [x] `.claude/agents/code-reviewer.md`
  - [x] `.claude/agents/test-writer.md`
  - [x] `.claude/agents/security-auditor.md`
- [ ] MCP integration: PostgreSQL MCP + GitHub MCP
  - [ ] PostgreSQL MCP ใช้บัญชีฐานข้อมูลแบบอ่านอย่างเดียว
  - [ ] GitHub MCP อ่าน token จากตัวแปรแวดล้อม ไม่ commit ลง repo
  - [ ] ทดสอบการเชื่อมต่อทั้งสองตัว
- [x] Hooks: lint/format/test อัตโนมัติหลังแก้ไขโค้ด
  - [x] ตั้ง hook ใน `.claude/settings.json`
  - [x] ยืนยันว่า hook รันจริงหลังแก้ไฟล์

### Phase 4 — Team & Containerization (วันที่ 4)
- [x] แชร์ .claude/ config ผ่าน Git ให้ทีมใช้ร่วมกัน
  - [x] Commit commands, agents, settings
  - [x] ใส่ `.claude/settings.local.json` และ `.env` ใน `.gitignore`
- [x] Git workflow: commit message convention, PR template, code review
  - [x] กำหนด commit convention
  - [x] `.github/pull_request_template.md`
- [x] กำหนดขั้นตอน review ก่อน merge
- [x] Dockerfile multi-stage build (standalone output)
  - [x] ตั้ง `output: "standalone"`
  - [x] รันด้วยผู้ใช้ที่ไม่ใช่ root และมี `.dockerignore`
- [x] Docker Compose (app + postgres)
  - [x] Volume เก็บข้อมูล และ healthcheck ของ postgres
  - [x] ขั้นตอนรัน migration
- [x] CI ด้วย GitHub Actions: build + push image ไป ghcr.io
  - [x] รัน lint และ test ก่อน build
  - [x] Tag image ด้วย commit SHA

### Phase 5 — Production (วันที่ 5)
- [ ] Deploy บน VPS Ubuntu: SSH hardening, UFW firewall
  - [ ] ใช้ SSH key และปิด password กับ root login
  - [ ] UFW เปิดเฉพาะ SSH, 80, 443
  - [ ] ไม่เปิดพอร์ต postgres ออกภายนอก
- [ ] Nginx reverse proxy + HTTPS ด้วย Let's Encrypt
  - [ ] Redirect HTTP ไป HTTPS
  - [ ] ทดสอบการต่ออายุใบรับรอง
- [ ] CD อัตโนมัติ: pull image ใหม่ + zero-downtime restart
  - [ ] Deploy หลัง CI ผ่าน
  - [ ] สลับ container เมื่อ health check ผ่าน
- [ ] Backup/Rollback strategy
  - [ ] Backup ฐานข้อมูลตามเวลา และเก็บสำเนานอกเครื่อง
  - [ ] ทดลอง restore จริง
  - [ ] Rollback ด้วย image tag ก่อนหน้า และมีแนวทางสำหรับ migration
- [ ] Monitoring: health check + alert
  - [x] Endpoint `/api/health` ตรวจการต่อฐานข้อมูล
  - [ ] แจ้งเตือนเมื่อระบบล่ม

### Phase 6 — ปรับยอดและรับคืน
- [x] ปรับยอดและรับคืน (F7)
  - [x] Migration ตามส่วนขยายของ Data Model
  - [x] ฟอร์มและเทสต์ขอบเขตจำนวน

### Phase 7 — ติดตามและแจ้งเตือน
- [x] ประวัติความเคลื่อนไหว (F8)
- [ ] อีเมลแจ้งเตือนใกล้หมด (F9)
  - [ ] เลือกบริการส่งอีเมล (SMTP หรือ Resend) ตั้งตัวแปรแวดล้อม และใช้ส่งลิงก์ตั้งรหัสผ่านใหม่ใน production ด้วย

### Phase 8 — ส่วนเสริม
- [ ] สแกนบาร์โค้ด/QR และพิมพ์ป้าย (F10)
- [x] Export CSV (F12)
- [x] นำเข้าสินค้าจาก CSV (F13)

## 5. บันทึกการตัดสินใจ (ปรับปรุง 2026-12-05)

| เรื่อง | การตัดสินใจ |
|---|---|
| ขอบเขต v1 | F1–F5, F7–F10, F12–F14 (เลข F6 และ F11 เว้นไว้ ไม่ใช้ซ้ำ) |
| Auth | ทำใน Phase 2 ด้วย Better Auth ยกเลิก Phase 4.5 |
| การสมัครสมาชิก | เปิดให้ทุกคนสมัคร |
| บทบาท แผนก ใบเบิกอนุมัติ พิมพ์ใบเบิก | ตัดออกจาก v1 |
| การเบิก | ตัดสต็อกทันที |
| F7–F13 | ทำใน Phase 6–8 หลัง production ดังนั้น v1 ครบเมื่อจบ Phase 8 |
| ราคา | เก็บเป็น `Product.price` ไม่เก็บตอนรับเข้า |
| รูปแบบ SKU | `SKU-1001` รันอัตโนมัติ |
| ที่ติดตั้ง | VPS Ubuntu |
| Export | CSV ที่เปิดใน Excel ได้ ยังไม่ทำ .xlsx |
