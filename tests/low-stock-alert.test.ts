import "dotenv/config"
import assert from "node:assert/strict"
import { after, before, beforeEach, describe, test } from "node:test"
import { syncLowStockAlert } from "@/lib/low-stock-alert"
import { prisma } from "@/lib/prisma"
import { stockIn, stockOut } from "@/lib/stock"
import { startSmtpServer } from "./smtp-server"
import { createTestUser, deleteTestUser } from "./test-user"

// เขียนข้อมูลลงฐานข้อมูลใน DATABASE_URL แล้วลบเฉพาะของตัวเองตอนจบ ห้ามรันกับ production
// อีเมลส่งไปที่ SMTP จำลองในเครื่องเท่านั้น
const createdIds: string[] = []
let userId = ""
let smtp: Awaited<ReturnType<typeof startSmtpServer>>

async function createProduct(quantity: number, reorderPoint: number) {
  const product = await prisma.product.create({
    data: {
      sku: `TEST-${crypto.randomUUID()}`,
      name: "สินค้าทดสอบแจ้งเตือน",
      category: "ทดสอบ",
      unit: "ชิ้น",
      price: 1,
      quantity,
      reorderPoint,
    },
  })
  createdIds.push(product.id)
  return product.id
}

async function issue(productId: string, quantity: number) {
  await stockOut({ productId, quantity, note: null, userId })
  await syncLowStockAlert(productId, true)
}

async function receive(productId: string, quantity: number) {
  await stockIn({ productId, quantity, note: null, userId })
  await syncLowStockAlert(productId, false)
}

const notifiedAt = async (id: string) =>
  (await prisma.product.findUniqueOrThrow({ where: { id } })).lowStockNotifiedAt

before(async () => {
  userId = await createTestUser()
  smtp = await startSmtpServer()
})

beforeEach(() => {
  smtp.received.length = 0
  process.env.SMTP_HOST = "127.0.0.1"
  process.env.SMTP_PORT = String(smtp.port)
  process.env.SMTP_USER = ""
  process.env.SMTP_FROM = "stockapp@example.test"
})

after(async () => {
  await smtp.close()
  await prisma.stockTransaction.deleteMany({ where: { productId: { in: createdIds } } })
  await prisma.product.deleteMany({ where: { id: { in: createdIds } } })
  await deleteTestUser(userId)
  await prisma.$disconnect()
})

describe("อีเมลแจ้งเตือนใกล้หมด", () => {
  test("ส่งถึงผู้ใช้ทุกคนครั้งเดียวเมื่อยอดข้ามจุดเตือน", async () => {
    const productId = await createProduct(10, 5)
    const users = await prisma.user.findMany({ select: { email: true } })

    await issue(productId, 4)
    assert.equal(smtp.received.length, 0, "ยอด 6 ยังไม่ถึงจุดเตือน")
    await issue(productId, 1)
    await issue(productId, 1)

    assert.equal(smtp.received.length, 1)
    assert.deepEqual(smtp.received[0].recipients.sort(), users.map((u) => u.email).sort())
    assert.doesNotMatch(smtp.received[0].data, /^Bcc:/im)
  })

  test("รับเข้าจนเกินจุดเตือนแล้วเบิกลงมาอีก ส่งอีกครั้ง", async () => {
    const productId = await createProduct(6, 5)

    await issue(productId, 1)
    await receive(productId, 10)
    await issue(productId, 10)

    assert.equal(smtp.received.length, 2)
  })

  test("รับเข้าสินค้าที่ยอดยังต่ำกว่าจุดเตือนไม่ส่งอีเมล", async () => {
    const productId = await createProduct(0, 5)

    await receive(productId, 2)

    assert.equal(smtp.received.length, 0)
  })

  test("สองคำขอแจ้งเตือนพร้อมกันส่งครั้งเดียว", async () => {
    const productId = await createProduct(1, 5)

    await Promise.all([syncLowStockAlert(productId, true), syncLowStockAlert(productId, true)])

    assert.equal(smtp.received.length, 1)
  })

  test("ส่งไม่สำเร็จไม่โยน error ยอดและรายการยังอยู่ และลองใหม่ได้", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    const productId = await createProduct(6, 5)
    // พอร์ต 1 ไม่มีบริการรับ
    process.env.SMTP_PORT = "1"

    await issue(productId, 1)

    assert.equal(log.mock.callCount(), 1)
    assert.equal(await notifiedAt(productId), null)
    assert.equal(await prisma.stockTransaction.count({ where: { productId } }), 1)

    process.env.SMTP_PORT = String(smtp.port)
    await issue(productId, 1)
    assert.equal(smtp.received.length, 1)
  })

  test("ไม่ได้ตั้งค่า SMTP ไม่ส่งและไม่จองสถานะ", async () => {
    const productId = await createProduct(1, 5)
    process.env.SMTP_HOST = ""

    await syncLowStockAlert(productId, true)

    assert.equal(smtp.received.length, 0)
    assert.equal(await notifiedAt(productId), null)
  })
})
