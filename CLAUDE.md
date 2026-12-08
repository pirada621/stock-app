# StockApp

ระบบคลังสินค้าเบิกจ่าย คลังเดียว หน้าจอภาษาไทย รองรับมือถือ
ข้อกำหนดทั้งหมดอยู่ใน `docs/spec.md` ให้ยึดไฟล์นั้นเป็นหลัก

@AGENTS.md

## วิธีทำงาน

- ทำตาม checklist ใน `docs/spec.md` ทีละขั้น จบขั้นแล้วหยุดรายงานให้ review ก่อนทำต่อ
- ติ๊ก `[x]` ใน spec เฉพาะข้อที่ทำเสร็จและตรวจแล้ว
- **ห้ามใส่ semicolon** ใน TypeScript/JavaScript ทุกไฟล์ รวมถึงไฟล์ที่เครื่องมือสร้างให้ (ยกเว้น `next-env.d.ts` และ `src/generated/`)

## Stack

- Next.js 16 (App Router) + TypeScript เปิด `cacheComponents` และ `partialPrefetching`
- Prisma **7.10.1** + `@prisma/adapter-pg` + PostgreSQL
- Tailwind CSS v4 + shadcn/ui (preset `base-nova` ใช้ Base UI ไม่ใช่ Radix)
- pnpm

ห้ามอัปเป็น Prisma 8 และต้องระบุเวอร์ชันเมื่อติดตั้งแพ็กเกจ Prisma (`prisma@latest` ชี้ไปที่ 8 รุ่น release candidate)

## คำสั่ง

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `pnpm dev` | รันแอปตอนพัฒนา |
| `pnpm build` | build สำหรับ production |
| `pnpm lint` | ตรวจ ESLint |
| `pnpm test` | รันเทสต์ (ต้องเปิดฐานข้อมูลก่อน) |
| `pnpm exec tsc --noEmit` | ตรวจ type |
| `pnpm db:start` / `pnpm db:stop` | เปิด/ปิดฐานข้อมูลจำลอง |
| `pnpm db:seed` | **ลบข้อมูลทั้งหมด** แล้วใส่ข้อมูลตัวอย่าง |
| `pnpm prisma migrate dev` | สร้างและรัน migration |
| `pnpm prisma generate` | สร้าง Prisma Client หลังแก้ schema |

เทสต์ใช้ `node:test` ผ่าน `pnpm test` อยู่ใน `tests/` เขียนข้อมูลลงฐานข้อมูลใน `DATABASE_URL` ห้ามรันกับ production

## โครงสร้างโฟลเดอร์

```
app/                  หน้าและ route (App Router)
components/ui/        component จาก shadcn/ui
lib/                  โค้ดที่ใช้ร่วมกัน
prisma/               schema.prisma, migrations/, seed.ts
src/generated/prisma/ Prisma Client ที่ generate (ไม่ commit ห้ามแก้)
docs/spec.md          specification
.claude/commands/     คำสั่ง /check, /reset-db, /next-step
prisma7.config.ts     ค่าตั้งของ Prisma CLI
```

- หน้าสินค้าอยู่ใน `app/products/` server actions อยู่ใน `app/products/actions.ts`
- เพราะเปิด `cacheComponents` ส่วนที่อ่านฐานข้อมูล `params` หรือ `searchParams` ต้องอยู่ใน `<Suspense>` และเรียก `await connection()` ก่อน query
- ฟอร์มที่ใช้ `useActionState` ต้องคืนค่าที่กรอกกลับมาเมื่อ error เพราะ React ล้างฟอร์มหลัง action
- รัน `pnpm build` ก่อน `tsc` เมื่อเพิ่ม route ใหม่ เพราะ type `PageProps` สร้างตอน build
- Auth ใช้ Better Auth (`lib/auth.ts`) ทุกหน้าที่ต้อง login และทุก server action ต้องเรียก `requireSession()` จาก `lib/session.ts` เพราะ `proxy.ts` ดูแค่ว่ามี cookie
- SKU มาจาก sequence `product_sku_seq` (เขียนใน SQL ของ migration)
- route ใต้ `app/api/` ไม่ผ่าน `proxy.ts` ต้องตรวจ session เองแล้วตอบ 401 (ดู `app/api/export/`)
- อีเมลส่งผ่าน `lib/mail.ts` (SMTP) แจ้งเตือนใกล้หมดอยู่ใน `lib/low-stock-alert.ts` เรียกด้วย `after()` และห้ามทำให้รายการสต็อกล้ม
- ไม่ใช้ `src/` กับโค้ดของแอป alias `@/*` ชี้ที่ root
- import Prisma Client จาก `@/src/generated/prisma/client` และ enum จาก `@/src/generated/prisma/enums`
- สร้าง `PrismaClient` ต้องส่ง adapter `PrismaPg` เข้าไป (ดูตัวอย่างใน `prisma/seed.ts`)

## ฐานข้อมูล

- เครื่องพัฒนานี้ใช้ `prisma dev` (ชื่อ `stock-app`) ไม่ใช่ PostgreSQL ที่ติดตั้งเอง ต้อง `pnpm db:start` หลังเปิดเครื่องใหม่
- พอร์ต 51214 (หลัก) และ 51215 (shadow) ค่าอยู่ใน `.env` ดูรูปแบบที่ `.env.example`
- ต้องมี `SHADOW_DATABASE_URL` ไม่อย่างนั้น `migrate dev` จะทิ้งตารางค้างในฐานข้อมูลหลัก
- `prisma dev` ทำงานทีละคำขอ เทสต์เบิกพร้อมกันผ่านแม้โค้ดผิด ต้องรัน `pnpm test` กับ PostgreSQL จริงจึงจะพิสูจน์ได้

## กฎความถูกต้องของสต็อก (ห้ามละเมิด)

โค้ดที่แก้ยอดสต็อกอยู่ใน `lib/stock.ts` ที่เดียว

1. `Product.quantity` เปลี่ยนได้ผ่านรับเข้า เบิก ปรับยอด และรับคืนใน `lib/stock.ts` เท่านั้น ทุกครั้งต้องมี `StockTransaction` ฟอร์มแก้ไขสินค้าแก้ยอดไม่ได้
2. บันทึก `StockTransaction` และแก้ยอดใน `prisma.$transaction` เดียวกัน
3. Stock Out ต้องใช้ conditional update (`quantity >= จำนวนที่เบิก`) ห้ามอ่านยอดมาเช็คแล้วค่อยเขียน แม้อยู่ใน transaction (ปรับยอดลดใช้กฎเดียวกัน ส่วนรับคืนต้องล็อกแถวสินค้าด้วย update ก่อนรวมยอดที่เคยคืน)
4. `StockTransaction` เพิ่มได้อย่างเดียว ห้ามแก้และลบ (ยกเว้น seed บนฐานข้อมูลพัฒนา)
5. ห้ามลบ `Product` ที่มีรายการเคลื่อนไหว (`onDelete: Restrict`) ต้องแสดงข้อความภาษาไทยบอกเหตุผล
6. `sku` ระบบสร้างให้ (`SKU-1001`, …) ไม่ซ้ำ และแก้ไม่ได้ สินค้าใหม่มียอด 0
7. สินค้าใกล้หมดคือ `quantity <= reorderPoint`
8. Validate ฝั่ง server เสมอ ข้อความ error เป็นภาษาไทย
9. CHECK constraint ใน migration (`quantity`, `reorderPoint`, `price` ≥ 0 และจำนวนในรายการ > 0) เขียนมือ ห้ามลบ เมื่อเพิ่มคอลัมน์ที่มีขอบเขตค่าให้เพิ่ม CHECK ใน SQL ด้วย
