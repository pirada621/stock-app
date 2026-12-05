---
description: สร้าง CRUD ของ Prisma model ตาม convention ของโปรเจกต์
argument-hint: "<ชื่อ Prisma model>"
---

สร้าง CRUD ของ Prisma model ชื่อ `$ARGUMENTS`

อ่านก่อนเขียนโค้ด: @prisma/schema.prisma และ @CLAUDE.md
อ่านคู่มือที่เกี่ยวข้องใน `node_modules/next/dist/docs/` ตาม `AGENTS.md` ด้วย

## 1. ตรวจก่อนเริ่ม

ถ้าเข้าข้อใดข้อหนึ่ง ให้หยุด บอกเหตุผล และถามผู้ใช้ก่อน

- ไม่ได้ระบุชื่อ model หรือไม่มี model นี้ใน schema
- เป็นตารางของ Better Auth (`User`, `Session`, `Account`, `Verification`)
- เป็น `StockTransaction` (เพิ่มได้อย่างเดียว ทำ update/delete ไม่ได้)
- model นี้มีหน้าหรือ action อยู่แล้ว เช่น `Product` อยู่ใน `app/products/` ห้ามสร้างซ้ำหรือเขียนทับ

ชื่อที่ใช้

- `[Model]` คือชื่อตาม schema
- `[model_lower]` คือชื่อ model ตัวพิมพ์เล็กทั้งหมด ใช้กับชื่อไฟล์ โฟลเดอร์ และ route
- Prisma accessor เป็น camelCase เช่น `prisma.stockTransaction`

## 2. ของที่ต้องมีก่อน

สร้างเฉพาะที่ยังไม่มี ถ้ามีแล้วให้ใช้ของเดิมและเพิ่มต่อท้าย

- แพ็กเกจ `zod` (`pnpm add zod`)
- `lib/types.ts` ที่ export `ActionResult`

  ```ts
  export type ActionResult =
    | { success: true }
    | {
        success: false
        message?: string
        errors?: Record<string, string[] | undefined>
        values?: Record<string, string>
      }
  ```

- `lib/validations.ts` และ `lib/queries.ts`
- `components/ui/dialog.tsx` (`pnpm dlx shadcn add dialog` แล้วลบ semicolon)

## 3. ไฟล์ที่ต้องสร้าง

### `lib/validations.ts`

เพิ่ม Zod schema ของ model ข้อความ error เป็นภาษาไทย
ไม่รับ `id`, `createdAt`, `updatedAt`, `deletedAt` และฟิลด์ที่ระบบสร้างเอง

### `app/actions/[model_lower].ts`

- ขึ้นต้นไฟล์ด้วย `'use server'`
- มี create / update / delete คืนค่า `Promise<ActionResult>`
- ทุก action เรียก `await requireSession()` จาก `lib/session.ts` เป็นอย่างแรก
- validate ด้วย Zod schema ฝั่ง server เสมอ
- เมื่อ error ให้คืนค่าที่กรอกใน `values`
- ถ้า model มี `deletedAt` ให้ delete แบบ soft-delete (ตั้ง `deletedAt`) และ update เฉพาะแถวที่ `deletedAt: null`
- ถ้าไม่มี `deletedAt` ให้ลบจริง และแสดงข้อความภาษาไทยเมื่อ foreign key ไม่ยอมให้ลบ ห้ามแก้ schema เพื่อเพิ่ม `deletedAt` เอง
- เรียก `revalidatePath` หลัง mutation ที่สำเร็จทุกครั้ง
- `requireSession()` ใช้ `redirect` จึงห้ามอยู่ใน `try`

### `lib/queries.ts`

เพิ่ม read query ของ model ถ้ามี `deletedAt` ต้อง filter `deletedAt: null` ทุก query

### `app/[model_lower]/page.tsx`

- เป็น React Server Component
- โปรเจกต์เปิด `cacheComponents` **ห้ามใส่ `export const dynamic = 'force-dynamic'`** ให้ใช้ส่วนที่อยู่ใน `<Suspense>` ซึ่งเรียก `await connection()` แล้ว `await requireSession()` ก่อน query (ดูตัวอย่างใน `app/products/page.tsx`)
- ถ้ามี component `AppShell` ให้ครอบด้วย `AppShell` ถ้าไม่มี ไม่ต้องสร้าง เพราะ `app/layout.tsx` ให้ header และ `<main>` อยู่แล้ว
- มีสถานะกำลังโหลดและไม่มีข้อมูล ใช้งานบนมือถือได้

### `components/[model_lower]/`

- ฟอร์มเพิ่มและแก้ไขแบบ dialog และปุ่มลบที่ยืนยันด้วย `components/ui/alert-dialog.tsx`
- ใช้ `useActionState` เติมค่าจาก `values` กลับเมื่อ error และปิด dialog เมื่อสำเร็จ
- component เป็น Base UI ใช้ prop `render` ไม่ใช่ `asChild`
- แปลงค่า `Decimal` เป็น string หรือ number ก่อนส่งเข้า client component

## 4. กฎ

- ห้ามมี semicolon ในไฟล์ TypeScript รวมถึงไฟล์ที่เครื่องมือสร้างให้
- ข้อความบนหน้าจอเป็นภาษาไทย
- ใช้ design token จาก `app/globals.css` เช่น `text-muted-foreground`, `bg-destructive` ห้าม hardcode สี hex
- ทำตาม "กฎความถูกต้องของสต็อก" ใน `CLAUDE.md` โดยเฉพาะห้ามแก้ยอดสต็อกนอก `lib/stock.ts`
- ไม่แก้ schema หรือโค้ดของ model อื่น และไม่ commit

## 5. ตรวจและรายงาน

รัน `pnpm lint`, `pnpm build` แล้ว `pnpm exec tsc --noEmit` และค้นหา semicolon ในไฟล์ที่สร้างหรือแก้
จากนั้นรายงานเป็นภาษาไทย: ไฟล์ที่สร้างและแก้, ผลการตรวจ, สิ่งที่ยังไม่ได้ทดสอบ แล้วหยุดรอ review
