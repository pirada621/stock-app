import assert from "node:assert/strict"
import { beforeEach, describe, mock, test } from "node:test"

// ใช้ Prisma จำลอง ถ้าการกัน id พัง เทสต์จะไม่แก้หรือลบข้อมูลจริง
const writes: string[] = []
let databaseDown = false

mock.module("@/lib/prisma", {
  namedExports: {
    prisma: {
      product: {
        updateMany: async () => {
          writes.push("updateMany")
          return { count: 1 }
        },
        deleteMany: async () => {
          writes.push("deleteMany")
          return { count: 1 }
        },
      },
      stockTransaction: {
        count: async () => {
          if (databaseDown) throw new Error("ฐานข้อมูลล่ม (จำลอง)")
          return 0
        },
      },
    },
  },
})
mock.module("@/lib/session", { namedExports: { requireSession: async () => ({}) } })
mock.module("next/cache", { namedExports: { revalidatePath: () => {} } })

const form = () => {
  const data = new FormData()
  const values = { name: "ทดสอบ", category: "ทดสอบ", unit: "ชิ้น", reorderPoint: "0", price: "1" }
  for (const [name, value] of Object.entries(values)) data.set(name, value)
  return data
}

const badIds: [string, unknown][] = [
  ["undefined", undefined],
  ["null", null],
  ["ข้อความว่าง", ""],
  ["ตัวเลข", 1],
  ["object not", { not: "x" }],
  ["object notIn", { notIn: [] }],
  ["array", ["x"]],
]

describe("server action ของสินค้า", () => {
  beforeEach(() => {
    writes.length = 0
    databaseDown = false
  })

  for (const [label, id] of badIds) {
    test(`updateProduct ปฏิเสธ id ที่เป็น ${label}`, async () => {
      const { updateProduct } = await import("@/app/products/actions")
      const result = await updateProduct(id as string, {}, form())
      assert.equal(result.message, "ไม่พบสินค้านี้ อาจถูกลบไปแล้ว")
      assert.equal(result.values?.name, "ทดสอบ")
      assert.deepEqual(writes, [])
    })

    test(`deleteProduct ปฏิเสธ id ที่เป็น ${label}`, async () => {
      const { deleteProduct } = await import("@/app/products/actions")
      const result = await deleteProduct(id as string)
      assert.equal(result.message, "ไม่พบสินค้านี้ อาจถูกลบไปแล้ว")
      assert.deepEqual(writes, [])
    })
  }

  test("deleteProduct คืนข้อความภาษาไทยและ log error เดิมเมื่อฐานข้อมูลล่ม", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    databaseDown = true
    const { deleteProduct } = await import("@/app/products/actions")
    const result = await deleteProduct("x")
    assert.equal(result.message, "ลบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง")
    assert.ok(log.mock.callCount() > 0)
    assert.deepEqual(writes, [])
  })
})
