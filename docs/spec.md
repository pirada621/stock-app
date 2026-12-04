# StockApp: Specification

ระบบคลังสินค้าเบิกจ่าย | ปรับปรุงล่าสุด 2026-12-04

> **ลำดับการทำ:** Phase 1 → 2 → 3 → 4 → **4.5** → 5 → 6 → 7 → 8
> Phase 1–5 คือแผนหลัก Phase 4.5 (login และสิทธิ์) ต้องเสร็จก่อน deploy ส่วน Phase 6–8 ทำต่อหลังขึ้น production

## 1. ภาพรวมระบบ (System Overview)

### เป้าหมาย
รู้ยอดสต็อกจริง เบิกจ่ายโดยไม่เกินจำนวนที่มี และรู้ว่าสินค้าใดใกล้หมด

### ขอบเขต
- คลังเดียว
- หน้าจอภาษาไทย รองรับมือถือ
- ติดตั้งบน Cloud (ตามแผน Phase 5 คือ VPS Ubuntu)

### ผู้ใช้และบทบาท [Phase 4.5]
เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน Admin สร้างบัญชีให้ ผู้ใช้สังกัดแผนก

| บทบาท | หน้าที่หลัก |
|---|---|
| Admin | จัดการผู้ใช้ แผนก และทำได้ทุกงาน |
| หัวหน้า | อนุมัติหรือปฏิเสธใบเบิกของแผนกตัวเอง |
| เจ้าหน้าที่คลัง | รับเข้า จ่ายของ ปรับยอด รับคืน |
| ผู้ขอเบิก | ยื่นใบเบิกและติดตามสถานะ |

### Tech Stack
- Next.js 16 (App Router) + TypeScript
- Prisma + PostgreSQL
- Tailwind CSS v4 + shadcn/ui
- pnpm

### นอกขอบเขต v1
หลายคลังและการโอนย้าย, ต้นทุนเฉลี่ยและมูลค่าสต็อก, ผู้ขายและใบสั่งซื้อ, lot และวันหมดอายุ, ทยอยจ่ายหลายครั้ง, แจ้งเตือนทาง LINE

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
- `Product.quantity` เปลี่ยนได้ผ่าน Stock In / Stock Out เท่านั้น ฟอร์มแก้ไขสินค้าแก้ยอดไม่ได้
- การบันทึกรายการและการแก้ยอดอยู่ใน `prisma.$transaction` เดียวกัน
- Stock Out ใช้ conditional update (`quantity >= จำนวนที่เบิก`) เพื่อกันสองคนเบิกพร้อมกันจนยอดติดลบ การอ่านยอดมาเช็คก่อนแล้วค่อยเขียนไม่พอ แม้อยู่ใน transaction
- เพิ่ม CHECK constraint `quantity >= 0` ใน migration SQL
- `StockTransaction` เพิ่มได้อย่างเดียว แก้และลบไม่ได้

### ส่วนขยายของ Data Model หลัง Phase 4
Model ข้างบนใช้ใน Phase 1–4 จากนั้นเพิ่มด้วย migration ตามตาราง

| Phase | สิ่งที่เพิ่ม |
|---|---|
| 4.5 | `User` (email, role, departmentId, active), `Department`, ตาราง session ของระบบ auth, `StockTransaction.userId` (ว่างได้สำหรับรายการเก่า) |
| 6 | `Requisition`, `RequisitionItem` (requestedQty, approvedQty, returnedQty), `Product.reserved` (0 ≤ reserved ≤ quantity), `StockTransaction.requisitionId?`, เพิ่มค่า `ADJUST_IN`, `ADJUST_OUT`, `RETURN` ใน `TransactionType` |
| 7 | `Product.lowStockNotifiedAt?` |
| 8 | `Product.barcode?` (unique) |

## 3. ฟีเจอร์และ Acceptance Criteria

### 3.1 ฟีเจอร์ในแผน (Phase 2)

#### F1. จัดการสินค้า (CRUD)
- [ ] สร้างสินค้าด้วย name, category, unit, reorderPoint, price แล้วระบบสร้าง SKU ที่ไม่ซ้ำให้
- [ ] สินค้าใหม่มียอดคงเหลือ 0
- [ ] ดูรายการและรายละเอียดสินค้าได้ ค้นหาด้วยชื่อหรือ SKU ได้
- [ ] แก้ไขข้อมูลได้ ยกเว้น SKU และยอดคงเหลือ
- [ ] ลบสินค้าที่ไม่มีรายการเคลื่อนไหวได้ โดยมีหน้าต่างยืนยัน
- [ ] ลบสินค้าที่มีรายการแล้วไม่ได้ และแสดงข้อความบอกเหตุผล
- [ ] ข้อมูลไม่ครบหรือค่าติดลบ ถูกปฏิเสธพร้อมข้อความภาษาไทย

#### F2. รับสินค้าเข้า (Stock In)
- [ ] เลือกสินค้า กรอกจำนวนเต็มมากกว่า 0 และหมายเหตุ (ไม่บังคับ)
- [ ] ยอดคงเหลือเพิ่มตามจำนวน และมีรายการประเภท `IN`
- [ ] ไม่ต้องกรอกผู้ขาย ราคา หรือ lot

#### F3. เบิกจ่าย (Stock Out)
- [ ] เบิกไม่เกินยอดคงเหลือได้ ยอดลดและมีรายการประเภท `OUT`
- [ ] เบิกเกินยอดถูกปฏิเสธ แสดงยอดที่มี และไม่มีข้อมูลใดเปลี่ยน
- [ ] สองคำขอเบิกของชิ้นสุดท้ายพร้อมกัน สำเร็จเพียงคำขอเดียว
- [ ] จำนวน 0 ติดลบ หรือทศนิยม ถูกปฏิเสธ

#### F4. Dashboard และแจ้งเตือนในแอป
- [ ] แสดงจำนวนรายการสินค้า จำนวนสินค้าใกล้หมด และความเคลื่อนไหวล่าสุด
- [ ] สินค้าที่ `quantity <= reorderPoint` อยู่ในรายการใกล้หมด
- [ ] หลังรับเข้าจนยอดเกินจุดเตือน สินค้าหายจากรายการใกล้หมด
- [ ] ใช้งานบนจอมือถือได้

### 3.2 ฟีเจอร์ส่วนขยาย (Phase 4.5 และ 6–8)

#### F5. ผู้ใช้ สิทธิ์ และแผนก [Phase 4.5]
- [ ] Login ด้วยอีเมลและรหัสผ่านได้ Admin สร้างและปิดบัญชีได้
- [ ] มี 4 บทบาท และผู้ใช้สังกัดแผนก
- [ ] การกระทำที่เกินสิทธิ์ถูกปฏิเสธที่ฝั่ง server

#### F6. ใบเบิกแบบมีการอนุมัติ (แทนการตัดสต็อกทันทีของ F3) [Phase 6]
- [ ] ผู้ขอยื่นใบ → หัวหน้าแผนกอนุมัติ → เจ้าหน้าที่คลังจ่าย
- [ ] จองสต็อกตั้งแต่ยื่นใบ ขอเกินยอดพร้อมเบิก (คงเหลือ − จอง) ไม่ได้
- [ ] หัวหน้าปรับลดจำนวนได้ คลังจ่ายครบตามที่อนุมัติในครั้งเดียว
- [ ] ปฏิเสธ ยกเลิก หรือปรับลด แล้วคืนยอดจอง
- [ ] หัวหน้าอนุมัติใบของตัวเองไม่ได้ ใบนั้นหรือแผนกที่ไม่มีหัวหน้าให้ Admin อนุมัติ
- [ ] ยกเลิกได้ก่อนจ่าย: ผู้ขอ (ก่อนอนุมัติ), เจ้าหน้าที่คลังหรือ Admin (หลังอนุมัติ)
- [ ] กดอนุมัติหรือจ่ายซ้ำ มีผลครั้งเดียว
- [ ] แจ้งเตือนใกล้หมด (F4) เปลี่ยนมาคิดจากยอดพร้อมเบิก

#### F7. ปรับยอดและรับคืน [Phase 6]
- [ ] ปรับยอด +/− ต้องระบุเหตุผล และยอดไม่ต่ำกว่ายอดจอง
- [ ] รับคืนอ้างใบเบิกเดิม ไม่เกินจำนวนที่จ่ายลบที่คืนแล้ว
- [ ] รายการเดิมแก้และลบไม่ได้

#### F8. ประวัติความเคลื่อนไหวสต็อก [Phase 7]
- [ ] กรองตามสินค้า ประเภท และช่วงวันที่ได้
- [ ] แสดงผู้ทำรายการและเวลา

#### F9. แจ้งเตือนทางอีเมล [Phase 7]
- [ ] ส่งถึงเจ้าหน้าที่คลังและ Admin ครั้งเดียวเมื่อยอดข้ามจุดเตือน
- [ ] อีเมลส่งไม่สำเร็จ ต้องไม่ทำให้รายการสต็อกล้ม

#### F10. สแกนบาร์โค้ด/QR [Phase 8]
- [ ] สแกนด้วยกล้องมือถือหรือเครื่องสแกน USB เพื่อเลือกสินค้าได้
- [ ] พิมพ์ป้าย QR ของ SKU ได้

#### F11. พิมพ์ใบเบิก [Phase 8]
- [ ] พิมพ์หรือบันทึก PDF จากเบราว์เซอร์ได้ ภาษาไทยถูกต้อง มีช่องลงชื่อผู้รับ

#### F12. Export CSV/Excel [Phase 8]
- [ ] Export ยอดคงเหลือและประวัติเป็น CSV (UTF-8 BOM) เปิดใน Excel อ่านภาษาไทยได้

#### F13. นำเข้าสินค้าจาก CSV [Phase 8]
- [ ] แสดง preview และแจ้งแถวที่ผิดก่อนบันทึก
- [ ] มีแถวผิดแม้แถวเดียว ไม่บันทึกทั้งไฟล์
- [ ] ยอดตั้งต้นถูกบันทึกเป็นรายการรับเข้า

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
- [ ] CRUD สินค้าครบวงจร (Create/Read/Update/Delete)
  - [ ] หน้ารายการ สร้าง แก้ไข และยืนยันการลบ
  - [ ] Validate ฝั่ง server
- [ ] Stock In / Stock Out พร้อมกันเบิกเกินด้วย prisma.$transaction
  - [ ] ฟอร์มรับเข้าและเบิกจ่าย
  - [ ] Conditional update กันยอดติดลบ
  - [ ] เทสต์เบิกเกินและเบิกพร้อมกัน
- [ ] Dashboard + แจ้งเตือนสินค้าใกล้หมด
  - [ ] การ์ดสรุปและความเคลื่อนไหวล่าสุด
  - [ ] รายการสินค้าใกล้หมด
- [ ] Custom Slash Commands สำหรับงานที่ทำบ่อย
  - [ ] เลือกงานที่ทำบ่อย และสร้างคำสั่งใน `.claude/commands/`

### Phase 3 — Agentic Quality (วันที่ 3)
- [ ] Sub-agents: code-reviewer, test-writer, security-auditor
  - [ ] `.claude/agents/code-reviewer.md`
  - [ ] `.claude/agents/test-writer.md`
  - [ ] `.claude/agents/security-auditor.md`
- [ ] MCP integration: PostgreSQL MCP + GitHub MCP
  - [ ] PostgreSQL MCP ใช้บัญชีฐานข้อมูลแบบอ่านอย่างเดียว
  - [ ] GitHub MCP อ่าน token จากตัวแปรแวดล้อม ไม่ commit ลง repo
  - [ ] ทดสอบการเชื่อมต่อทั้งสองตัว
- [ ] Hooks: lint/format/test อัตโนมัติหลังแก้ไขโค้ด
  - [ ] ตั้ง hook ใน `.claude/settings.json`
  - [ ] ยืนยันว่า hook รันจริงหลังแก้ไฟล์

### Phase 4 — Team & Containerization (วันที่ 4)
- [ ] แชร์ .claude/ config ผ่าน Git ให้ทีมใช้ร่วมกัน
  - [ ] Commit commands, agents, settings
  - [ ] ใส่ `.claude/settings.local.json` และ `.env` ใน `.gitignore`
- [ ] Git workflow: commit message convention, PR template, code review
  - [ ] กำหนด commit convention
  - [ ] `.github/pull_request_template.md`
- [ ] กำหนดขั้นตอน review ก่อน merge
- [ ] Dockerfile multi-stage build (standalone output)
  - [ ] ตั้ง `output: "standalone"`
  - [ ] รันด้วยผู้ใช้ที่ไม่ใช่ root และมี `.dockerignore`
- [ ] Docker Compose (app + postgres)
  - [ ] Volume เก็บข้อมูล และ healthcheck ของ postgres
  - [ ] ขั้นตอนรัน migration
- [ ] CI ด้วย GitHub Actions: build + push image ไป ghcr.io
  - [ ] รัน lint และ test ก่อน build
  - [ ] Tag image ด้วย commit SHA

### Phase 4.5 — Auth & สิทธิ์ (ต้องเสร็จก่อน Phase 5)
- [ ] Login ด้วยอีเมลและรหัสผ่าน (F5)
  - [ ] ติดตั้ง Better Auth และเพิ่ม migration
  - [ ] Seed บัญชี Admin แรก โดยอ่านรหัสผ่านจากตัวแปรแวดล้อม
- [ ] บทบาทและแผนก
  - [ ] หน้า Admin จัดการผู้ใช้และแผนก
- [ ] ตรวจสิทธิ์ฝั่ง server
  - [ ] ทุกหน้าและทุก action ของ Phase 2 ต้อง login และตรวจบทบาท
  - [ ] บันทึกผู้ทำรายการใน `StockTransaction`
  - [ ] ก่อนมี F6: รับเข้าและเบิกจ่ายทำได้เฉพาะ Admin และเจ้าหน้าที่คลัง
  - [ ] ให้ security-auditor ตรวจ และเทสต์ว่าคำขอที่ไม่มีสิทธิ์ถูกปฏิเสธ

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
  - [ ] Endpoint `/api/health` ตรวจการต่อฐานข้อมูล
  - [ ] แจ้งเตือนเมื่อระบบล่ม

### Phase 6 — เบิกจ่ายแบบอนุมัติ
- [ ] ใบเบิกและการจองสต็อก (F6)
  - [ ] Migration ตามส่วนขยายของ Data Model และ CHECK constraint ของ `reserved`
  - [ ] ยื่น อนุมัติ จ่าย ปฏิเสธ ยกเลิก
  - [ ] เทสต์จองพร้อมกันและกดซ้ำ
- [ ] ปรับยอดและรับคืน (F7)
  - [ ] ฟอร์มและเทสต์ขอบเขตจำนวน

### Phase 7 — ติดตามและแจ้งเตือน
- [ ] ประวัติความเคลื่อนไหว (F8)
- [ ] อีเมลแจ้งเตือนใกล้หมด (F9)
  - [ ] เลือกบริการส่งอีเมล (SMTP หรือ Resend) และตั้งตัวแปรแวดล้อม

### Phase 8 — ส่วนเสริม
- [ ] สแกนบาร์โค้ด/QR และพิมพ์ป้าย (F10)
- [ ] พิมพ์ใบเบิก (F11)
- [ ] Export CSV (F12)
- [ ] นำเข้าสินค้าจาก CSV (F13)

## 5. บันทึกการตัดสินใจ (2026-12-04)

| เรื่อง | การตัดสินใจ |
|---|---|
| F5–F13 | อยู่ในขอบเขต v1 ทั้งหมด |
| Login และสิทธิ์ | ทำเป็น Phase 4.5 ก่อน deploy |
| F6–F13 | ทำใน Phase 6–8 หลัง production ดังนั้น v1 ครบเมื่อจบ Phase 8 |
| การเบิก | Phase 2–5 ตัดสต็อกทันที และเปลี่ยนเป็นใบเบิกแบบอนุมัติใน Phase 6 |
| ราคา | เก็บเป็น `Product.price` ไม่เก็บตอนรับเข้า |
| รูปแบบ SKU | `SKU-1001` รันอัตโนมัติ |
| ที่ติดตั้ง | VPS Ubuntu |
| Export | CSV ที่เปิดใน Excel ได้ ยังไม่ทำ .xlsx |
