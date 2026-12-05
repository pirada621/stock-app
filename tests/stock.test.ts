import "dotenv/config"
import assert from "node:assert/strict"
import { after, before, describe, test } from "node:test"
import { prisma } from "@/lib/prisma"
import { stockIn, stockOut } from "@/lib/stock"
import { validateStock } from "@/lib/stock-validation"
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
  const transactions = await prisma.stockTransaction.findMany({ where: { productId } })
  return { quantity: product.quantity, transactions }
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

describe("รับเข้าและเบิกจ่าย", () => {
  test("รับเข้าแล้วยอดเพิ่ม และมีรายการ IN", async () => {
    const productId = await createProduct(2)

    const result = await stockIn({ productId, quantity: 5, note: "ทดสอบ", userId })

    assert.equal(result.success, true)
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 7)
    assert.deepEqual(
      transactions.map((t) => [t.type, t.quantity, t.note]),
      [["IN", 5, "ทดสอบ"]],
    )
    assert.equal(transactions[0].userId, userId)
  })

  test("เบิกเท่ายอดคงเหลือได้ และมีรายการ OUT", async () => {
    const productId = await createProduct(3)

    const result = await stockOut({ productId, quantity: 3, note: null, userId })

    assert.equal(result.success, true)
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 0)
    assert.deepEqual(
      transactions.map((t) => [t.type, t.quantity]),
      [["OUT", 3]],
    )
  })

  test("เบิกเกินยอดถูกปฏิเสธ บอกยอดที่มี และไม่มีข้อมูลเปลี่ยน", async () => {
    const productId = await createProduct(3)

    const result = await stockOut({ productId, quantity: 4, note: null, userId })

    assert.deepEqual(result, { success: false, message: "ยอดคงเหลือไม่พอ มีอยู่ 3 ชิ้น" })
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 3)
    assert.equal(transactions.length, 0)
  })

  test("สองคำขอเบิกชิ้นสุดท้ายพร้อมกัน สำเร็จคำขอเดียว", async () => {
    // คำขอสองตัวอาจไม่ชนกันทุกครั้ง จึงลองหลายรอบ
    for (let round = 0; round < 20; round++) {
      const productId = await createProduct(1)

      const results = await Promise.all([
        stockOut({ productId, quantity: 1, note: null, userId }),
        stockOut({ productId, quantity: 1, note: null, userId }),
      ])

      assert.equal(results.filter((r) => r.success).length, 1, `รอบที่ ${round + 1}`)
      const { quantity, transactions } = await getState(productId)
      assert.equal(quantity, 0)
      assert.equal(transactions.length, 1)
    }
  })

  test("เบิกพร้อมกัน 10 คำขอจากยอด 4 สำเร็จ 4 คำขอ", async () => {
    const productId = await createProduct(4)

    const results = await Promise.all(
      Array.from({ length: 10 }, () => stockOut({ productId, quantity: 1, note: null, userId })),
    )

    assert.equal(results.filter((r) => r.success).length, 4)
    const { quantity, transactions } = await getState(productId)
    assert.equal(quantity, 0)
    assert.equal(transactions.length, 4)
  })

  test("สินค้าที่ไม่มีอยู่ถูกปฏิเสธ", async () => {
    const input = { productId: "no-such-product", quantity: 1, note: null, userId }

    assert.equal((await stockIn(input)).success, false)
    assert.equal((await stockOut(input)).success, false)
  })
})

describe("ตรวจจำนวน", () => {
  for (const quantity of ["", "0", "-1", "1.5", "abc", "1e3", "2147483648"]) {
    test(`ปฏิเสธจำนวน "${quantity}"`, () => {
      const result = validateStock({ productId: "x", quantity, note: "" })
      assert.equal(result.success, false)
    })
  }

  test("หมายเหตุว่างเก็บเป็น null", () => {
    const result = validateStock({ productId: "x", quantity: "2", note: "" })
    assert.deepEqual(result, { success: true, data: { productId: "x", quantity: 2, note: null } })
  })
})
