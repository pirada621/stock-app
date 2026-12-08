import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../src/generated/prisma/client"
import { TransactionType } from "../src/generated/prisma/enums"
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

const products = [
  {
    sku: "SKU-1001",
    name: "น้ำดื่มขวดใหญ่ 1.5L",
    category: "เครื่องดื่ม",
    unit: "แพ็ค",
    quantity: 120,
    reorderPoint: 20,
    price: 89,
  },
  {
    sku: "SKU-1002",
    name: "กาแฟดำกระป๋อง 180ml",
    category: "เครื่องดื่ม",
    unit: "กระป๋อง",
    quantity: 8,
    reorderPoint: 24,
    price: 15,
  },
  {
    sku: "SKU-1003",
    name: "ปากกาลูกลื่น Pilot 0.5mm",
    category: "เครื่องเขียน",
    unit: "ด้าม",
    quantity: 0,
    reorderPoint: 20,
    price: 25,
  },
  {
    sku: "SKU-1004",
    name: "กระดาษ A4 70g/m² (รีม)",
    category: "เครื่องเขียน",
    unit: "รีม",
    quantity: 35,
    reorderPoint: 10,
    price: 120,
  },
  {
    sku: "SKU-1005",
    name: "เมาส์ไร้สาย Logitech M185",
    category: "อุปกรณ์ IT",
    unit: "ชิ้น",
    quantity: 5,
    reorderPoint: 5,
    price: 590,
  },
  {
    sku: "SKU-1006",
    name: "ถุงขยะดำ 30L (แพ็ค 50 ใบ)",
    category: "ของใช้",
    unit: "แพ็ค",
    quantity: 12,
    reorderPoint: 5,
    price: 45,
  },
  {
    sku: "SKU-1007",
    name: "กล่องกระดาษลูกฟูก เบอร์ 5",
    category: "บรรจุภัณฑ์",
    unit: "ใบ",
    quantity: 3,
    reorderPoint: 20,
    price: 18,
  },
]

// ยอดรับเข้าลบยอดเบิกของแต่ละสินค้า ต้องเท่ากับ quantity ข้างบน
// เรียงจากเก่าไปใหม่ daysAgo คือจำนวนวันย้อนหลัง
const transactions = [
  { sku: "SKU-1001", type: TransactionType.IN, quantity: 120, note: "รับเข้าตั้งต้น", daysAgo: 9 },
  { sku: "SKU-1002", type: TransactionType.IN, quantity: 48, note: "รับเข้าตั้งต้น", daysAgo: 8 },
  { sku: "SKU-1003", type: TransactionType.IN, quantity: 30, note: "รับเข้าตั้งต้น", daysAgo: 7 },
  { sku: "SKU-1004", type: TransactionType.IN, quantity: 35, note: "รับเข้าตั้งต้น", daysAgo: 6 },
  { sku: "SKU-1005", type: TransactionType.IN, quantity: 5, note: "รับเข้าตั้งต้น", daysAgo: 5 },
  { sku: "SKU-1006", type: TransactionType.IN, quantity: 12, note: "รับเข้าตั้งต้น", daysAgo: 4 },
  { sku: "SKU-1007", type: TransactionType.IN, quantity: 3, note: "รับเข้าตั้งต้น", daysAgo: 3 },
  { sku: "SKU-1002", type: TransactionType.OUT, quantity: 40, note: "เบิกใช้ในงานประชุม", daysAgo: 2 },
  { sku: "SKU-1003", type: TransactionType.OUT, quantity: 30, note: "เบิกให้แผนกบัญชี", daysAgo: 1 },
]

async function main() {
  const dayInMs = 24 * 60 * 60 * 1000

  await prisma.$transaction(async (tx) => {
    await tx.stockTransaction.deleteMany()
    await tx.product.deleteMany()

    const created = await tx.product.createManyAndReturn({ data: products })
    const idBySku = new Map(created.map((product) => [product.sku, product.id]))

    // ให้สินค้าที่สร้างใหม่ได้ SKU ต่อจาก SKU-1007
    await tx.$executeRaw`SELECT setval('product_sku_seq', 1007)`

    await tx.stockTransaction.createMany({
      data: transactions.map(({ sku, daysAgo, ...transaction }) => ({
        ...transaction,
        productId: idBySku.get(sku)!,
        createdAt: new Date(Date.now() - daysAgo * dayInMs),
      })),
    })
  })

  console.log(
    `Seed สำเร็จ: สินค้า ${products.length} รายการ, ความเคลื่อนไหว ${transactions.length} รายการ`,
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
