import "dotenv/config"
import assert from "node:assert/strict"
import { after, before, describe, test } from "node:test"
import { prisma } from "@/lib/prisma"
import { adjustStock, returnStock, stockOut } from "@/lib/stock"
import { MAX_QUANTITY, validateAdjust, validateReturn } from "@/lib/stock-validation"
import { createTestUser, deleteTestUser } from "./test-user"

// เขียนข้อมูลลงฐานข้อมูลใน DATABASE_URL แล้วลบเฉพาะของตัวเองตอนจบ ห้ามรันกับ production
const createdIds: string[] = []
let userId = ""

async function createProduct(quantity: number) {
  const product = await prisma.product.create({
    data: {
      sku: `TEST-${crypto.randomUUID()}`,
      name: "สินค้าทดสอบ",
      category: "ทดสอบ",
      unit: "ชิ้น",
      price: 1,
      quantity,
    },
  })
  createdIds.push(product.id)
  return product.id
}

async function getState(productId: string) {
  const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } })
  const transactions = await prisma.stockTransaction.findMany({
    where: { productId },
    orderBy: { createdAt: "asc" },
  })
  return { quantity: product.quantity, transactions }
}

// สร้างรายการเบิกจริง แล้วคืน id ของรายการนั้น
async function issue(productId: string, quantity: number) {
  await stockOut({ productId, quantity, note: null, userId })
  const row = await prisma.stockTransaction.findFirstOrThrow({
    where: { productId, type: "OUT" },
  })
  return row.id
}

function adjust(productId: string, direction: "in" | "out", quantity: number) {
  return adjustStock({ productId, direction, quantity, note: "นับสต็อก", userId })
}

function giveBack(transactionId: string, quantity: number) {
  return returnStock({ transactionId, quantity, note: null, userId })
}

before(async () => {
  userId = await createTestUser()
})

after(async () => {
  await prisma.stockTransaction.deleteMany({ where: { productId: { in: createdIds } } })
  await prisma.product.deleteMany({ where: { id: { in: createdIds } } })
  await deleteTestUser(userId)
  await prisma.$disconnect()
})

describe("ปรับยอด", () => {
  test("ปรับเพิ่มและลด ยอดเปลี่ยนและมีรายการพร้อมเหตุผล", async () => {
    const productId = await createProduct(5)

    await adjust(productId, "in", 3)
    await adjust(productId, "out", 8)

    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 0)
    assert.deepEqual(
      transactions.map((t) => [t.type, t.quantity, t.note, t.userId]),
      [
        ["ADJUST_IN", 3, "นับสต็อก", userId],
        ["ADJUST_OUT", 8, "นับสต็อก", userId],
      ],
    )
  })

  test("ปรับลดเกินยอดถูกปฏิเสธ และข้อมูลไม่เปลี่ยน", async () => {
    const productId = await createProduct(2)

    const result = await adjust(productId, "out", 3)

    assert.equal(result.success, false)
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 2)
    assert.equal(transactions.length, 0)
  })

  test("ปรับเพิ่มจนเกินค่าสูงสุดถูกปฏิเสธ", async () => {
    const productId = await createProduct(MAX_QUANTITY)

    const result = await adjust(productId, "in", 1)

    assert.equal(result.success, false)
    assert.equal((await getState(productId)).quantity, MAX_QUANTITY)
  })

  test("ต้องระบุเหตุผลและทิศทาง", () => {
    const values = { productId: "x", quantity: "1", direction: "in", note: "" }
    assert.equal(validateAdjust(values).success, false)
    assert.equal(validateAdjust({ ...values, note: "เสียหาย", direction: "up" }).success, false)
    assert.equal(validateAdjust({ ...values, note: "เสียหาย" }).success, true)
  })

  test("ฐานข้อมูลปฏิเสธรายการปรับยอดที่ไม่มีเหตุผล", async () => {
    const productId = await createProduct(1)

    await assert.rejects(
      prisma.stockTransaction.create({ data: { productId, type: "ADJUST_IN", quantity: 1 } }),
    )
  })
})

describe("รับคืน", () => {
  test("คืนบางส่วนจนครบได้ และอ้างรายการเบิกเดิม", async () => {
    const productId = await createProduct(10)
    const transactionId = await issue(productId, 4)

    const first = await giveBack(transactionId, 1)
    const second = await giveBack(transactionId, 3)

    assert.deepEqual(first, { success: true, productId })
    assert.equal(second.success, true)
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 10)
    assert.deepEqual(
      transactions.slice(1).map((t) => [t.type, t.quantity, t.returnOfId]),
      [
        ["RETURN", 1, transactionId],
        ["RETURN", 3, transactionId],
      ],
    )
  })

  test("คืนเกินจำนวนที่เบิกลบที่คืนแล้วถูกปฏิเสธ และยอดไม่เปลี่ยน", async () => {
    const productId = await createProduct(10)
    const transactionId = await issue(productId, 4)
    await giveBack(transactionId, 3)

    const result = await giveBack(transactionId, 2)

    assert.deepEqual(result, { success: false, message: "คืนได้อีกไม่เกิน 1" })
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 9)
    assert.equal(transactions.length, 2)
  })

  test("คืนพร้อมกันหลายคำขอ รวมแล้วไม่เกินจำนวนที่เบิก", async () => {
    const productId = await createProduct(3)
    const transactionId = await issue(productId, 3)

    const results = await Promise.all(Array.from({ length: 8 }, () => giveBack(transactionId, 1)))

    assert.equal(results.filter((r) => r.success).length, 3)
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 3)
    assert.equal(transactions.length, 4)
  })

  test("อ้างรายการที่ไม่ใช่การเบิกหรือไม่มีอยู่ถูกปฏิเสธ", async () => {
    const productId = await createProduct(0)
    await adjust(productId, "in", 1)
    const { transactions } = await getState(productId)

    for (const transactionId of [transactions[0].id, "no-such-transaction"]) {
      assert.equal((await giveBack(transactionId, 1)).success, false)
    }
    assert.equal((await getState(productId)).quantity, 1)
  })

  test("ตรวจข้อมูลฟอร์มรับคืน", () => {
    assert.equal(validateReturn({ transactionId: "", quantity: "1", note: "" }).success, false)
    assert.equal(validateReturn({ transactionId: "x", quantity: "0", note: "" }).success, false)
  })
})
