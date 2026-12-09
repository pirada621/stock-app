import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  productFields,
  readProductForm,
  validateProduct,
  type ProductField,
  type ProductFormValues,
} from "@/lib/product-validation"

const valid: ProductFormValues = {
  name: "ปากกา",
  category: "เครื่องเขียน",
  unit: "ด้าม",
  reorderPoint: "5",
  price: "12.50",
  barcode: "8850001112223",
}

function errorOf(field: ProductField, value: string) {
  const result = validateProduct({ ...valid, [field]: value })
  return result.success ? undefined : result.errors[field]
}

describe("readProductForm", () => {
  test("ตัดช่องว่างหน้าหลังของทุกฟิลด์", () => {
    const formData = new FormData()
    for (const field of productFields) formData.set(field, `  ${valid[field]}\t\n`)

    const values = readProductForm(formData)

    assert.deepEqual(values, valid)
  })

  test("ทิ้ง sku quantity และค่าอื่นที่แก้ไม่ได้", () => {
    const formData = new FormData()
    formData.set("sku", "SKU-9999")
    formData.set("quantity", "100")
    formData.set("id", "p1")

    const values = readProductForm(formData)

    assert.deepEqual(Object.keys(values), [...productFields])
  })

  test("ฟิลด์ที่ไม่ได้ส่งมาหรือเป็นไฟล์ได้ข้อความว่าง", () => {
    const formData = new FormData()
    formData.set("name", new Blob(["x"]), "x.txt")

    const values = readProductForm(formData)

    assert.equal(values.name, "")
    assert.equal(values.price, "")
  })
})

describe("validateProduct ข้อมูลถูกต้อง", () => {
  test("แปลง reorderPoint เป็นตัวเลข ส่วน price คงเป็นข้อความ", () => {
    const result = validateProduct(valid)

    assert.deepEqual(result, {
      success: true,
      data: { ...valid, reorderPoint: 5, price: "12.50" },
    })
  })

  test("ไม่กรอกบาร์โค้ดได้ค่า null", () => {
    const result = validateProduct({ ...valid, barcode: "" })

    assert.equal(result.success, true)
    assert.equal(result.success && result.data.barcode, null)
  })

  test("ไม่ส่งฟิลด์เกินจากที่กำหนดต่อไปให้ผู้เรียก", () => {
    const values = { ...valid, sku: "SKU-1", quantity: "99" }

    const result = validateProduct(values)

    assert.equal(result.success, true)
    assert.deepEqual(result.success && Object.keys(result.data), [...productFields])
  })
})

describe("validateProduct ข้อความ", () => {
  const fields = [
    ["name", "ชื่อสินค้า"],
    ["category", "หมวดหมู่"],
    ["unit", "หน่วยนับ"],
  ] as const

  for (const [field, label] of fields) {
    test(`${label}ต้องไม่ว่าง และยาวได้ไม่เกิน 200 ตัวอักษร`, () => {
      assert.equal(errorOf(field, ""), `กรุณากรอก${label}`)
      assert.equal(errorOf(field, "ก".repeat(200)), undefined)
      assert.equal(errorOf(field, "ก".repeat(201)), `${label}ยาวเกิน 200 ตัวอักษร`)
    })
  }

  test("รายงาน error ครบทุกฟิลด์ที่ผิดในครั้งเดียว โดยบาร์โค้ดว่างไม่ถือว่าผิด", () => {
    const empty = readProductForm(new FormData())

    const result = validateProduct(empty)

    assert.equal(result.success, false)
    assert.deepEqual(!result.success && Object.keys(result.errors), [
      "name",
      "category",
      "unit",
      "reorderPoint",
      "price",
    ])
  })
})

describe("validateProduct จุดเตือนใกล้หมด", () => {
  test("รับ 0 และค่าสูงสุดของ Int", () => {
    assert.equal(errorOf("reorderPoint", "0"), undefined)
    assert.equal(errorOf("reorderPoint", "2147483647"), undefined)
  })

  test("ปฏิเสธค่าที่เกิน Int", () => {
    assert.equal(errorOf("reorderPoint", "2147483648"), "จุดเตือนใกล้หมดมีค่ามากเกินไป")
  })

  test("ปฏิเสธค่าติดลบ", () => {
    assert.equal(errorOf("reorderPoint", "-1"), "จุดเตือนใกล้หมดต้องไม่ติดลบ")
  })

  test("ปฏิเสธทศนิยมและรูปแบบที่ไม่ใช่เลขล้วน", () => {
    for (const value of ["1.5", "1.0", "1e3", "+1", "0x10", "1,000", "๕", "abc", " 5"]) {
      assert.equal(errorOf("reorderPoint", value), "จุดเตือนใกล้หมดต้องเป็นจำนวนเต็ม", value)
    }
  })
})

describe("validateProduct ราคา", () => {
  test("รับ 0 ทศนิยมไม่เกิน 2 ตำแหน่ง และค่าสูงสุดของ Decimal(12,2)", () => {
    for (const value of ["0", "0.00", "1.5", "1.05", "9999999999.99"]) {
      assert.equal(errorOf("price", value), undefined, value)
    }
  })

  test("ปฏิเสธค่าตั้งแต่หนึ่งหมื่นล้าน", () => {
    assert.equal(errorOf("price", "10000000000"), "ราคาต่อหน่วยมีค่ามากเกินไป")
  })

  test("ปฏิเสธค่าติดลบ", () => {
    assert.equal(errorOf("price", "-0.01"), "ราคาต่อหน่วยต้องไม่ติดลบ")
  })

  test("ปฏิเสธทศนิยมเกิน 2 ตำแหน่งและรูปแบบที่ผิด", () => {
    for (const value of ["1.005", "1.", ".5", "1,000", "1e3", "+1", "NaN", "Infinity"]) {
      assert.equal(errorOf("price", value), "ราคาต้องเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง", value)
    }
  })
})

describe("validateProduct บาร์โค้ด", () => {
  const formatError = "บาร์โค้ดใช้ตัวอักษรอังกฤษ ตัวเลข หรือสัญลักษณ์ ไม่เว้นวรรค ไม่เกิน 64 ตัว"

  test("ยาวได้ไม่เกิน 64 ตัว", () => {
    assert.equal(errorOf("barcode", "a".repeat(64)), undefined)
    assert.equal(errorOf("barcode", "a".repeat(65)), formatError)
  })

  test("ปฏิเสธช่องว่าง ภาษาไทย และอักขระควบคุม", () => {
    for (const value of ["AB 12", "บาร์โค้ด", "AB\t12", "AB\n12", "AB\u000012"]) {
      assert.equal(errorOf("barcode", value), formatError, JSON.stringify(value))
    }
  })

  test("ห้ามขึ้นต้นด้วย SKU- ทั้งตัวพิมพ์เล็กและใหญ่", () => {
    for (const value of ["SKU-1001", "sku-1001", "Sku-x"]) {
      assert.equal(errorOf("barcode", value), "บาร์โค้ดห้ามขึ้นต้นด้วย SKU-", value)
    }
  })

  test("ปฏิเสธเลขยกกำลังที่ Excel แปลงมา", () => {
    for (const value of ["8.85001E+12", "8E+12", "8.85001e+12"]) {
      assert.match(errorOf("barcode", value) ?? "", /เลขยกกำลัง/, value)
    }
  })

  test("รับค่าที่มี SKU- อยู่ตรงอื่นหรือไม่มีขีด", () => {
    assert.equal(errorOf("barcode", "X-SKU-1"), undefined)
    assert.equal(errorOf("barcode", "SKU1001"), undefined)
  })
})
