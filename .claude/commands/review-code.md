---
description: review ไฟล์ตาม convention ของโปรเจกต์ โดยไม่แก้โค้ด
argument-hint: "@path/to/file"
---

ไฟล์ที่ต้อง review: $ARGUMENTS

ถ้าไม่ได้ระบุ path หรือหาไฟล์ไม่พบ ให้บอกผู้ใช้แล้วหยุด
(path ที่ขึ้นต้นด้วย `@` ให้ตัด `@` ออกเมื่อเปิดไฟล์)

อ่านไฟล์นั้นทั้งไฟล์ อ่าน @CLAUDE.md และโค้ดที่ไฟล์นั้นเรียกใช้เท่าที่จำเป็น
**ห้ามแก้ไฟล์** รายงานอย่างเดียว

## หัวข้อที่ตรวจ

1. **Correctness** — logic ผิด กรณีขอบ race condition และ "กฎความถูกต้องของสต็อก" ใน `CLAUDE.md`
2. **Convention**
   - ไม่มี semicolon
   - Server Action คืนค่า `ActionResult` จาก `lib/types.ts`
   - ถ้า model มี `deletedAt` ทุก read query ต้อง filter `deletedAt: null` (ดู `prisma/schema.prisma` ถ้าไม่มี field นี้ ไม่ต้องรายงาน)
   - ส่วนที่อ่านฐานข้อมูลอยู่ใน `<Suspense>` และเรียก `await connection()`
3. **Error Handling** — error ที่ถูกกลืน ข้อความภาษาไทย ฟอร์มคืนค่าที่กรอกเมื่อ error
4. **Performance** — N+1 query, query ที่ดึงเกินจำเป็น, index ที่ขาด, client component ที่ไม่จำเป็น
5. **Security** — `requireSession()` ในทุก server action และจุดอ่านข้อมูล, validate ฝั่ง server, raw SQL ที่ต่อ string, ข้อมูลลับที่หลุดไป client

ข้อที่ไม่เกี่ยวกับไฟล์นี้ให้ข้าม

## รูปแบบรายงาน (ภาษาไทย)

### ✅ ดีแล้ว

### ⚠️ ควรปรับ

### ❌ ต้องแก้ด่วน

- ทุกข้อใน ⚠️ และ ❌ ระบุหัวข้อที่ตรวจ ตำแหน่ง `ไฟล์:บรรทัด` ผลที่จะเกิด และวิธีแก้
- ❌ ใช้กับบั๊ก ช่องโหว่ ข้อมูลเสียหาย หรือผิดกฎสต็อก
- ⚠️ ใช้กับคุณภาพโค้ดและ convention
- รายงานเฉพาะสิ่งที่ยืนยันจากโค้ดได้ ถ้าไม่แน่ใจให้บอกว่ายังไม่ได้ยืนยัน
- หมวดที่ไม่มีรายการให้เขียนว่า "ไม่มี"
- action เดิมที่ใช้ type อื่นแทน `ActionResult` (เช่น `ProductFormState`) ให้จัดเป็น ⚠️ ไม่ใช่ ❌
