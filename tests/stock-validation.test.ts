import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  isRecordId,
  MAX_QUANTITY,
  readStockForm,
  validateAdjust,
  validateReturn,
  validateStock,
} from "@/lib/stock-validation"

const stock = { productId: "p1", quantity: "3", note: "" }
const adjust = { ...stock, direction: "in", note: "นับสต็อก" }
const withdrawal = { transactionId: "t1", quantity: "3", note: "" }

function formOf(entries: Record<string, string>) {
  const formData = new FormData()
  for (const [key, value] of Object.entries(entries)) formData.set(key, value)
  return formData
}

describe("isRecordId", () => {
  test("รับตัวอักษรอังกฤษ ตัวเลข ขีดกลาง ขีดล่าง ยาว 1 ถึง 64 ตัว", () => {
    for (const value of ["a", "cm1abc_DEF-9", "a".repeat(64)]) {
      assert.equal(isRecordId(value), true, value)
    }
  })

  test("ปฏิเสธค่าว่าง ยาวเกิน และอักขระอื่น", () => {
    for (const value of ["", "a".repeat(65), "a b", "../x", "a'b", "ก", "a\n"]) {
      assert.equal(isRecordId(value), false, JSON.stringify(value))
    }
  })

  test("ปฏิเสธค่าที่ไม่ใช่ข้อความ", () => {
    for (const value of [undefined, null, 1, ["p1"], { id: "p1" }]) {
      assert.equal(isRecordId(value), false, String(value))
    }
  })
})

describe("readStockForm", () => {
  test("ตัดช่องว่างหน้าหลัง และไม่มีฟิลด์ transactionId direction ถ้าไม่ได้ส่งมา", () => {
    const formData = formOf({ productId: " p1 ", quantity: " 3 ", note: "  ด่วน\n" })

    const values = readStockForm(formData)

    assert.deepEqual(values, { productId: "p1", quantity: "3", note: "ด่วน" })
  })

  test("อ่าน transactionId และ direction เมื่อส่งมา แม้เป็นค่าว่าง", () => {
    const formData = formOf({ transactionId: " t1 ", direction: "" })

    const values = readStockForm(formData)

    assert.deepEqual(values, {
      productId: "",
      quantity: "",
      note: "",
      transactionId: "t1",
      direction: "",
    })
  })

  test("ค่าที่เป็นไฟล์ได้ข้อความว่าง", () => {
    const formData = new FormData()
    formData.set("quantity", new Blob(["5"]), "q.txt")

    assert.equal(readStockForm(formData).quantity, "")
  })
})

describe("การตรวจจำนวน", () => {
  const cases: [string, string][] = [
    ["", "กรุณากรอกจำนวน"],
    ["0", "จำนวนต้องมากกว่า 0"],
    ["000", "จำนวนต้องมากกว่า 0"],
    ["-1", "จำนวนต้องมากกว่า 0"],
    ["1.5", "จำนวนต้องเป็นจำนวนเต็ม"],
    ["1.0", "จำนวนต้องเป็นจำนวนเต็ม"],
    ["1e3", "จำนวนต้องเป็นจำนวนเต็ม"],
    ["+1", "จำนวนต้องเป็นจำนวนเต็ม"],
    ["1,000", "จำนวนต้องเป็นจำนวนเต็ม"],
    ["๕", "จำนวนต้องเป็นจำนวนเต็ม"],
    [String(MAX_QUANTITY + 1), "จำนวนมากเกินไป"],
  ]

  test("ฟอร์มรับเข้าเบิก ปรับยอด และรับคืน ปฏิเสธจำนวนที่ผิดด้วยข้อความเดียวกัน", () => {
    for (const [quantity, message] of cases) {
      const results = [
        validateStock({ ...stock, quantity }),
        validateAdjust({ ...adjust, quantity }),
        validateReturn({ ...withdrawal, quantity }),
      ]

      for (const result of results) {
        assert.deepEqual(result, { success: false, errors: { quantity: message } }, quantity)
      }
    }
  })

  test("รับ 1 และค่าสูงสุด แล้วแปลงเป็นตัวเลข", () => {
    for (const quantity of [1, MAX_QUANTITY]) {
      const result = validateStock({ ...stock, quantity: String(quantity) })

      assert.equal(result.success && result.data.quantity, quantity)
    }
  })
})

describe("validateStock", () => {
  test("หมายเหตุว่างได้ค่า null", () => {
    const result = validateStock(stock)

    assert.deepEqual(result, {
      success: true,
      data: { productId: "p1", quantity: 3, note: null },
    })
  })

  test("หมายเหตุยาวได้ไม่เกิน 500 ตัวอักษร", () => {
    const longest = validateStock({ ...stock, note: "ก".repeat(500) })
    const tooLong = validateStock({ ...stock, note: "ก".repeat(501) })

    assert.equal(longest.success, true)
    assert.deepEqual(tooLong, {
      success: false,
      errors: { note: "หมายเหตุยาวเกิน 500 ตัวอักษร" },
    })
  })

  test("productId ผิดรูปแบบต้องให้เลือกสินค้า", () => {
    for (const productId of ["", "../p1"]) {
      const result = validateStock({ ...stock, productId })

      assert.deepEqual(result, { success: false, errors: { productId: "กรุณาเลือกสินค้า" } })
    }
  })
})

describe("validateAdjust", () => {
  test("รับทิศทาง in และ out", () => {
    for (const direction of ["in", "out"]) {
      const result = validateAdjust({ ...adjust, direction })

      assert.deepEqual(result, {
        success: true,
        data: { productId: "p1", direction, quantity: 3, note: "นับสต็อก" },
      })
    }
  })

  test("ปฏิเสธทิศทางอื่นหรือไม่ได้เลือก", () => {
    for (const direction of [undefined, "", "IN", "up"]) {
      const result = validateAdjust({ ...adjust, direction })

      assert.deepEqual(result, {
        success: false,
        errors: { direction: "กรุณาเลือกว่าจะเพิ่มหรือลดยอด" },
      })
    }
  })

  test("บังคับกรอกเหตุผล รวมถึงกรณีกรอกแต่ช่องว่างในฟอร์ม", () => {
    const values = readStockForm(formOf({ ...adjust, note: "   " }))

    const result = validateAdjust(values)

    assert.deepEqual(result, { success: false, errors: { note: "กรุณากรอกเหตุผลที่ปรับยอด" } })
  })

  test("เหตุผลยาวเกิน 500 ตัวอักษรถูกปฏิเสธ", () => {
    const result = validateAdjust({ ...adjust, note: "ก".repeat(501) })

    assert.deepEqual(result, { success: false, errors: { note: "หมายเหตุยาวเกิน 500 ตัวอักษร" } })
  })

  test("productId ผิดรูปแบบต้องให้เลือกสินค้า", () => {
    const result = validateAdjust({ ...adjust, productId: "" })

    assert.deepEqual(result, { success: false, errors: { productId: "กรุณาเลือกสินค้า" } })
  })
})

describe("validateReturn", () => {
  test("ข้อมูลถูกต้อง หมายเหตุว่างได้ค่า null", () => {
    const result = validateReturn(withdrawal)

    assert.deepEqual(result, {
      success: true,
      data: { transactionId: "t1", quantity: 3, note: null },
    })
  })

  test("ไม่มีหรือผิดรูปแบบ transactionId ต้องให้เลือกรายการเบิก", () => {
    for (const transactionId of [undefined, "", "a b"]) {
      const result = validateReturn({ ...withdrawal, transactionId })

      assert.deepEqual(result, {
        success: false,
        errors: { transactionId: "กรุณาเลือกรายการเบิก" },
      })
    }
  })
})
