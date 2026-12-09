import assert from "node:assert/strict"
import { beforeEach, describe, mock, test } from "node:test"

// ใช้ Prisma จำลองเพื่อตรวจเงื่อนไขที่โค้ดส่งให้ฐานข้อมูล: ใกล้หมดคือ quantity <= reorderPoint
// ไฟล์นี้ไม่ได้พิสูจน์ว่าฐานข้อมูลคัดแถวถูก และไม่แตะฐานข้อมูลหรือส่งอีเมลจริง
// ถ้า mock ไม่ทำงาน URL นี้ทำให้ client จริงต่อฐานข้อมูลพัฒนาไม่ได้
process.env.DATABASE_URL = "postgresql://none:none@127.0.0.1:1/none"

type Args = { where: Record<string, unknown>; orderBy?: unknown }

// ตัวแทนการอ้างคอลัมน์ reorderPoint ของแถวเดียวกัน
const reorderPointColumn = { column: "reorderPoint" }
const productQueries: Args[] = []
const updates: Args[] = []
const lowStockRows = [{ id: "p1" }]
let claimedCount = 0
let mailCount = 0

mock.module("@/lib/prisma", {
  namedExports: {
    prisma: {
      product: {
        fields: { reorderPoint: reorderPointColumn },
        count: async () => 7,
        findMany: async (args: Args) => {
          productQueries.push(args)
          return lowStockRows
        },
        updateMany: async (args: Args) => {
          updates.push(args)
          return { count: claimedCount }
        },
      },
      stockTransaction: { findMany: async () => [] },
    },
  },
})

mock.module("@/lib/mail", {
  namedExports: {
    isMailConfigured: () => true,
    sendMail: async () => {
      mailCount++
    },
  },
})

// เทียบตัว operator และต้องเป็นการอ้างคอลัมน์ ไม่ใช่ตัวเลขคงที่
function assertComparesWithReorderPoint(where: Record<string, unknown>, operator: "lte" | "gt") {
  const filter = where.quantity as Record<string, unknown>
  assert.deepEqual(Object.keys(filter), [operator])
  assert.equal(filter[operator], reorderPointColumn)
}

beforeEach(() => {
  productQueries.length = 0
  updates.length = 0
  claimedCount = 0
  mailCount = 0
})

describe("รายการสินค้าใกล้หมดบน Dashboard", () => {
  test("คัดด้วย quantity <= reorderPoint โดยไม่มีเงื่อนไขอื่น", async () => {
    const { getDashboard } = await import("@/lib/dashboard")

    const dashboard = await getDashboard()

    assert.equal(productQueries.length, 1)
    assert.deepEqual(Object.keys(productQueries[0].where), ["quantity"])
    assertComparesWithReorderPoint(productQueries[0].where, "lte")
    assert.equal(dashboard.lowStock, lowStockRows)
    assert.equal(dashboard.productCount, 7)
  })

  test("เรียงยอดน้อยก่อน แล้วเรียงตาม SKU", async () => {
    const { getDashboard } = await import("@/lib/dashboard")

    await getDashboard()

    assert.deepEqual(productQueries[0].orderBy, [{ quantity: "asc" }, { sku: "asc" }])
  })
})

describe("เงื่อนไขใกล้หมดของการแจ้งเตือน", () => {
  test("ล้างสถานะแจ้งแล้วเฉพาะเมื่อ quantity > reorderPoint ยอดเท่าจุดเตือนยังถือว่าใกล้หมด", async () => {
    const { syncLowStockAlert } = await import("@/lib/low-stock-alert")

    await syncLowStockAlert("p1", false)

    assert.equal(updates.length, 1)
    assert.equal(updates[0].where.id, "p1")
    assertComparesWithReorderPoint(updates[0].where, "gt")
    assert.equal(mailCount, 0)
  })

  test("จองการแจ้งเตือนเมื่อ quantity <= reorderPoint และยังไม่เคยแจ้ง", async () => {
    const { syncLowStockAlert } = await import("@/lib/low-stock-alert")

    await syncLowStockAlert("p1", true)

    assert.equal(updates.length, 2)
    assert.equal(updates[1].where.id, "p1")
    assert.equal(updates[1].where.lowStockNotifiedAt, null)
    assertComparesWithReorderPoint(updates[1].where, "lte")
    assert.equal(mailCount, 0, "จองไม่โดนแถวใดต้องไม่ส่ง")
  })
})
