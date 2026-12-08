import "dotenv/config"
import assert from "node:assert/strict"
import { after, before, beforeEach, describe, mock, test } from "node:test"
import { prisma } from "@/lib/prisma"
import { stockOut } from "@/lib/stock"
import { createTestUser, deleteTestUser } from "./test-user"

// เขียนข้อมูลลงฐานข้อมูลใน DATABASE_URL แล้วลบเฉพาะของตัวเองตอนจบ ห้ามรันกับ production
// กรณีพื้นฐาน (เบิกพอดียอด เบิกเกิน เบิกพร้อมกัน) อยู่ใน stock.test.ts แล้ว
const createdIds: string[] = []
let userId = ""
const revalidated: unknown[][] = []

// จำลองเฉพาะ session และ cache ของ Next ส่วนฐานข้อมูลเป็นของจริง
mock.module("@/lib/session", {
  namedExports: { requireSession: async () => ({ user: { id: userId } }) },
})
mock.module("next/server", { namedExports: { after: () => {} } })
mock.module("next/cache", {
  namedExports: { revalidatePath: (...args: unknown[]) => revalidated.push(args) },
})

async function createProduct(quantity: number) {
  const product = await prisma.product.create({
    data: {
      sku: `TEST-${crypto.randomUUID()}`,
      name: "สินค้าทดสอบเบิก",
      category: "ทดสอบ",
      unit: "ชิ้น",
      price: 1,
      quantity,
    },
  })
  createdIds.push(product.id)
  return product.id
}

// อ่านทั้งแถว รวม updatedAt เพื่อพิสูจน์ว่าไม่มีข้อมูลใดเปลี่ยน
function snapshot(productId: string) {
  return prisma.product.findUniqueOrThrow({
    where: { id: productId },
    include: { transactions: { orderBy: { createdAt: "asc" } } },
  })
}

function form(values: Record<string, string>) {
  const data = new FormData()
  for (const [name, value] of Object.entries(values)) data.set(name, value)
  return data
}

async function runAction(values: Record<string, string>) {
  const { stockOutAction } = await import("@/app/stock/actions")
  return stockOutAction({}, form(values))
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

describe("เบิกจ่ายถูกปฏิเสธแล้วข้อมูลไม่เปลี่ยน", () => {
  for (const [label, stock, requested] of [
    ["ยอดเป็น 0", 0, 1],
    ["ขอมากกว่ายอดมาก", 3, 2147483647],
  ] as const) {
    test(`${label} ทั้งแถวสินค้าและรายการเหมือนเดิม`, async () => {
      // arrange
      const productId = await createProduct(stock)
      const before = await snapshot(productId)

      // act
      const result = await stockOut({ productId, quantity: requested, note: null, userId })

      // assert
      assert.deepEqual(result, {
        success: false,
        message: `ยอดคงเหลือไม่พอ มีอยู่ ${stock} ชิ้น`,
      })
      assert.deepEqual(await snapshot(productId), before)
    })
  }

  test("บันทึกรายการไม่สำเร็จหลังหักยอดแล้ว ยอดถูก rollback", async () => {
    // arrange
    const productId = await createProduct(5)
    const before = await snapshot(productId)

    // act
    // PostgreSQL ไม่รับอักขระ NUL ในข้อความ การสร้างรายการจึงล้มหลัง updateMany สำเร็จ
    const attempt = stockOut({ productId, quantity: 2, note: "ก\u0000ข", userId })

    // assert
    await assert.rejects(attempt)
    assert.deepEqual(await snapshot(productId), before)
  })

  for (const quantity of [0, -1]) {
    test(`เรียก stockOut ตรงด้วยจำนวน ${quantity} ถูก CHECK constraint กันและ rollback`, async () => {
      // arrange
      const productId = await createProduct(5)
      const before = await snapshot(productId)

      // act
      const attempt = stockOut({ productId, quantity, note: null, userId })

      // assert
      await assert.rejects(attempt)
      assert.deepEqual(await snapshot(productId), before)
    })
  }
})

describe("เบิกพร้อมกันด้วยจำนวนมากกว่าหนึ่ง", () => {
  test("ยอด 5 สองคำขอเบิกคำขอละ 3 สำเร็จคำขอเดียว เหลือ 2", async () => {
    // arrange
    const productId = await createProduct(5)

    // act
    const results = await Promise.all([
      stockOut({ productId, quantity: 3, note: null, userId }),
      stockOut({ productId, quantity: 3, note: null, userId }),
    ])

    // assert
    assert.equal(results.filter((r) => r.success).length, 1)
    assert.deepEqual(
      results.filter((r) => !r.success),
      [{ success: false, message: "ยอดคงเหลือไม่พอ มีอยู่ 2 ชิ้น" }],
    )
    const after = await snapshot(productId)
    assert.equal(after.quantity, 2)
    assert.deepEqual(
      after.transactions.map((t) => [t.type, t.quantity]),
      [["OUT", 3]],
    )
  })
})

describe("server action เบิกจ่าย", () => {
  beforeEach(() => {
    revalidated.length = 0
  })

  test("เบิกสำเร็จ ยอดลด มีรายการ OUT แล้วพาไปหน้าสินค้า", async () => {
    // arrange
    const productId = await createProduct(5)

    // act
    // userId ที่แนบมากับฟอร์มต้องถูกเมิน
    const attempt = runAction({ productId, quantity: " 2 ", note: " ใช้งาน ", userId: "forged" })

    // assert
    await assert.rejects(attempt, (error: unknown) =>
      String((error as { digest?: string }).digest).includes(`;/products/${productId};`),
    )
    const after = await snapshot(productId)
    assert.equal(after.quantity, 3)
    assert.deepEqual(
      after.transactions.map((t) => [t.type, t.quantity, t.note]),
      [["OUT", 2, "ใช้งาน"]],
    )
    assert.equal(after.transactions[0].userId, userId)
    assert.deepEqual(revalidated, [["/products", "layout"]])
  })

  test("เบิกเกินยอด คืนข้อความและค่าที่กรอก โดยข้อมูลไม่เปลี่ยน", async () => {
    // arrange
    const productId = await createProduct(3)
    const before = await snapshot(productId)
    const values = { productId, quantity: "4", note: "ด่วน" }

    // act
    const state = await runAction(values)

    // assert
    assert.deepEqual(state, { message: "ยอดคงเหลือไม่พอ มีอยู่ 3 ชิ้น", values })
    assert.deepEqual(await snapshot(productId), before)
    assert.deepEqual(revalidated, [["/stock", "layout"]])
  })

  for (const [quantity, message] of [
    ["0", "จำนวนต้องมากกว่า 0"],
    ["-1", "จำนวนต้องมากกว่า 0"],
    ["1.5", "จำนวนต้องเป็นจำนวนเต็ม"],
    ["", "กรุณากรอกจำนวน"],
  ]) {
    test(`จำนวน "${quantity}" ถูกปฏิเสธและข้อมูลไม่เปลี่ยน`, async () => {
      // arrange
      const productId = await createProduct(3)
      const before = await snapshot(productId)
      const values = { productId, quantity, note: "" }

      // act
      const state = await runAction(values)

      // assert
      assert.deepEqual(state, { errors: { quantity: message }, values })
      assert.deepEqual(await snapshot(productId), before)
      assert.deepEqual(revalidated, [])
    })
  }

  test("ฐานข้อมูล error กลางคัน คืนข้อความภาษาไทย log error และยอดไม่เปลี่ยน", async (t) => {
    // arrange
    const log = t.mock.method(console, "error", () => {})
    const productId = await createProduct(5)
    const before = await snapshot(productId)
    const values = { productId, quantity: "2", note: "ก\u0000ข" }

    // act
    const state = await runAction(values)

    // assert
    assert.deepEqual(state, { message: "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", values })
    assert.equal(log.mock.callCount(), 1)
    assert.deepEqual(await snapshot(productId), before)
  })
})
