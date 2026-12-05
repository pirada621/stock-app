---
description: วิเคราะห์ผลกระทบและวางแผนฟีเจอร์ใหม่ รอยืนยันก่อนลงมือ
argument-hint: "<ชื่อฟีเจอร์>"
---

ฟีเจอร์ที่ต้องการ: $ARGUMENTS

ถ้าไม่ได้ระบุชื่อฟีเจอร์ ให้ถามก่อน

## 1. วิเคราะห์ (ยังไม่แก้ไฟล์ใด)

อ่าน @prisma/schema.prisma @CLAUDE.md และ @docs/spec.md แล้วอ่านโค้ดส่วนที่เกี่ยวข้อง

สรุปให้ผู้ใช้เป็นภาษาไทย

- กระทบ model และ field ไหน ต้องมี migration หรือไม่
- กระทบไฟล์ หน้า และ server action ไหน
- ฟีเจอร์นี้อยู่ใน spec แล้วหรือยัง (ข้อไหน Phase ไหน) อยู่ "นอกขอบเขต v1" หรือข้าม Phase ที่ยังไม่เสร็จหรือไม่
- ขัดกับ "กฎความถูกต้องของสต็อก" หรือไม่
- เรื่องที่ยังไม่ชัดและต้องให้ผู้ใช้ตัดสินใจ

## 2. เสนอแผน แล้วหยุดรอ

แสดงแผนเป็น checklist `- [ ]` ตามลำดับที่จะทำ รวม migration, เทสต์ และ Acceptance Criteria

เตือนผู้ใช้ให้อัปเดต `docs/spec.md` พร้อมร่างข้อความที่จะเพิ่มหรือแก้

จากนั้น **หยุดรอการยืนยัน** ห้ามสร้างหรือแก้ไฟล์ ติดตั้งแพ็กเกจ หรือรัน migration จนกว่าผู้ใช้จะยืนยันแผน

## 3. ลงมือหลังยืนยัน

- อัปเดต `docs/spec.md` ตามที่ยืนยันก่อนเขียนโค้ด เพราะ spec เป็นข้อกำหนดหลัก
- ทำตาม checklist และอ่านคู่มือใน `node_modules/next/dist/docs/` ตาม `AGENTS.md`
- ตรวจด้วย `pnpm lint`, `pnpm build`, `pnpm exec tsc --noEmit` และ `pnpm test`
- ติ๊ก `[x]` เฉพาะข้อที่ตรวจแล้ว รายงานผล แล้วหยุดรอ review ห้าม commit

## กฎ

- ห้ามมี semicolon ในไฟล์ TypeScript/JavaScript
- ใช้ TypeScript strict ห้ามใช้ `any` หรือ `@ts-ignore` เพื่อเลี่ยง type error
- mutation ทำผ่าน Server Actions ที่เรียก `requireSession()` และ validate ฝั่ง server
- Server Action คืนค่า `ActionResult` จาก `lib/types.ts` ถ้ายังไม่มีไฟล์นี้ ให้ใส่การสร้างไว้ในแผน และไม่แก้ action เดิมนอกขอบเขตฟีเจอร์
