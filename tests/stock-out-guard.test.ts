import assert from "node:assert/strict"
import { beforeEach, describe, mock, test } from "node:test"

// ใช้ Prisma จำลองเพื่อตรวจว่า stockOut ตัดสินจาก conditional update ไม่ใช่จากยอดที่อ่านมา
// ฐานข้อมูล prisma dev ทำงานทีละคำขอ เทสต์เบิกพร้อมกันจึงจับการอ่านแล้วค่อยเขียนไม่ได้แน่นอน
// ไฟล์นี้ไม่ได้พิสูจน์พฤติกรรมการล็อกแถวของ PostgreSQL
const calls: [string, unknown][] = []
let updatedCount = 1
let readQuantity = 0

const tx = {
  product: {
    updateMany: async (args: unknown) => {
      calls.push(["updateMany", args])
      return { count: updatedCount }
    },
    findUnique: async (args: unknown) => {
      calls.push(["findUnique", args])
      return { quantity: readQuantity, unit: "ชิ้น" }
    },
  },
  stockTransaction: {
    create: async (args: unknown) => {
      calls.push(["create", args])
      return {}
    },
  },
}

// client นอก transaction มีแค่ $transaction ถ้าโค้ดอ่านหรือเขียนนอก transaction เทสต์จะล้ม
mock.module("@/lib/prisma", {
  namedExports: {
    prisma: { $transaction: async (run: (client: typeof tx) => unknown) => run(tx) },
  },
})

async function withdraw() {
  const { stockOut } = await import("@/lib/stock")
  return stockOut({ productId: "p1", quantity: 3, note: null, userId: "u1" })
}

const conditionalUpdate = [
  "updateMany",
  { where: { id: "p1", quantity: { gte: 3 } }, data: { quantity: { decrement: 3 } } },
]

describe("การกันเบิกพร้อมกันของ stockOut", () => {
  beforeEach(() => {
    calls.length = 0
  })

  test("หักยอดด้วยเงื่อนไข quantity >= จำนวนเบิก โดยไม่อ่านยอดก่อน", async () => {
    // arrange
    updatedCount = 1
    readQuantity = 0

    // act
    const result = await withdraw()

    // assert
    assert.deepEqual(result, { success: true })
    assert.deepEqual(calls, [
      conditionalUpdate,
      ["create", { data: { productId: "p1", quantity: 3, note: null, userId: "u1", type: "OUT" } }],
    ])
  })

  test("ถ้า conditional update ไม่โดนแถวใด ต้องปฏิเสธและไม่สร้างรายการ แม้ยอดที่อ่านทีหลังจะพอ", async () => {
    // arrange
    updatedCount = 0
    readQuantity = 100

    // act
    const result = await withdraw()

    // assert
    assert.equal(result.success, false)
    assert.deepEqual(
      calls.map(([name]) => name),
      ["updateMany", "findUnique"],
    )
    assert.deepEqual(calls[0], conditionalUpdate)
  })
})
