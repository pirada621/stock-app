import assert from "node:assert/strict"
import { describe, test } from "node:test"
import { historyWhere, readHistoryFilters } from "@/lib/history"

describe("ตัวกรองประวัติ", () => {
  test("ทิ้งค่าที่ผิดรูปแบบ", () => {
    const filters = readHistoryFilters({
      product: ["a", "b"],
      type: "toString",
      from: "2026-13-40",
      to: "เมื่อวาน",
    })

    assert.deepEqual(filters, { product: "", type: "", from: "", to: "" })
  })

  test("ช่วงวันที่นับตามเวลาไทยและรวมวันสุดท้าย", () => {
    const filters = readHistoryFilters({ type: "RETURN", from: "2026-12-01", to: "2026-12-01" })

    assert.deepEqual(historyWhere(filters), {
      productId: undefined,
      type: "RETURN",
      createdAt: {
        gte: new Date("2026-11-30T17:00:00.000Z"),
        lt: new Date("2026-12-01T17:00:00.000Z"),
      },
    })
  })
})
