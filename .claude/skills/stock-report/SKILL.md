---
name: stock-report
description: สร้างรายงานสถานะสต็อกและสรุปสินค้าใกล้หมดของ stock-app ในรูปแบบมาตรฐาน ใช้เมื่อถูกถามเรื่องสรุปสถานะสต็อก สินค้าใกล้หมด สินค้าหมด รายการที่ต้องสั่งซื้อ รายงานคลังสินค้า หรือ stock summary
---

# รายงานสถานะสต็อก

อ่านข้อมูลอย่างเดียว ห้ามแก้ข้อมูลในฐานข้อมูล

## 1. ดึงข้อมูลปัจจุบันจากฐานข้อมูล

ดึงใหม่ทุกครั้ง ห้ามใช้ตัวเลขจาก `prisma/seed.ts` หรือจากบทสนทนาก่อนหน้า

ถ้ามีเครื่องมือ `execute_sql` ของ MCP server `postgres` ให้รัน

```sql
SELECT "sku", "name", "quantity", "reorderPoint" FROM "Product" ORDER BY "sku"
```

ถ้าไม่มี ให้รันจาก root ของโปรเจกต์ด้วย Bash (ต้อง `pnpm db:start` ก่อน)

```bash
node --import tsx -e "
require('dotenv/config')
const { PrismaPg } = require('@prisma/adapter-pg')
const { PrismaClient } = require('./src/generated/prisma/client')
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })
prisma.product
  .findMany({ select: { sku: true, name: true, quantity: true, reorderPoint: true }, orderBy: { sku: 'asc' } })
  .then((rows) => console.log(JSON.stringify(rows)))
  .finally(() => prisma.\$disconnect())
"
```

ถ้าดึงข้อมูลไม่ได้ ให้แจ้ง error และหยุด ห้ามแต่งข้อมูล

## 2. กำหนดสถานะ

ตรวจตามลำดับ ใช้ข้อแรกที่ตรง

| เงื่อนไข | สถานะ |
|---|---|
| `quantity == 0` | 🔴 หมดแล้ว |
| `quantity <= reorderPoint` | ⚠️ ใกล้หมด |
| นอกเหนือจากนี้ | ปกติ |

## 3. รูปแบบรายงาน

เรียงแถว: 🔴 หมดแล้ว, ⚠️ ใกล้หมด, ปกติ แล้วเรียงตาม `sku` ในแต่ละกลุ่ม แสดงสินค้าครบทุกรายการ

```markdown
## รายงานสถานะสต็อก วันที่ <วัน เดือน พ.ศ.>

| sku | name | quantity | reorderPoint | สถานะ |
|---|---|---:|---:|---|
| <sku> | <ชื่อสินค้า> | <ยอด> | <จุดสั่งซื้อ> | <สถานะ> |

### สรุป

- จำนวนสินค้าทั้งหมด: <n> รายการ
- ต้องสั่งซื้อ: <n> รายการ (หมดแล้ว <n>, ใกล้หมด <n>)

### รายการที่ต้องสั่งซื้อ

- <sku> <ชื่อสินค้า> (เหลือ <ยอด>, จุดสั่งซื้อ <จุดสั่งซื้อ>)
```

- ใช้วันที่ปัจจุบัน
- รายการที่ต้องสั่งซื้อคือสินค้าที่ `quantity <= reorderPoint` รวมสินค้าที่หมดแล้ว
- ถ้าไม่มี ให้เขียนว่า "ไม่มีรายการที่ต้องสั่งซื้อ"
- ถ้าไม่มีสินค้าเลย ให้เขียนว่า "ยังไม่มีสินค้าในระบบ" แทนตาราง
- ถ้าผู้ใช้ถามเฉพาะสินค้าใกล้หมด ตารางแสดงเฉพาะรายการที่ต้องสั่งซื้อได้ แต่สรุปยังนับจากสินค้าทั้งหมด
- ห้ามเสนอจำนวนที่ควรสั่ง เพราะระบบไม่มีข้อมูลนี้

## กฎ

ห้ามใส่ semicolon ในตัวอย่างโค้ดใด ๆ ทั้ง SQL, TypeScript และ shell
