import assert from "node:assert/strict"
import { describe, test } from "node:test"
import { BinaryBitmap, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from "@zxing/library"
import QRCode from "qrcode"
import { parseCsv, toCsv } from "@/lib/csv"
import { parseImport } from "@/lib/product-import"
import { findByCode } from "@/lib/scan"

describe("CSV", () => {
  test("มี BOM และอ่านกลับได้ค่าเดิม", () => {
    const rows = [
      ["ชื่อ", "หมายเหตุ"],
      ['ท่อ 1/2"', "บรรทัดหนึ่ง\nสอง, สาม"],
    ]

    const csv = toCsv(rows)

    assert.equal(csv.charCodeAt(0), 0xfeff)
    assert.deepEqual(parseCsv(csv), rows)
  })

  test("กันข้อความที่ Excel จะตีความเป็นสูตร แต่ตัวเลขติดลบคงเดิม", () => {
    assert.equal(toCsv([["=1+1", "@x", -3, null]]), "﻿'=1+1,'@x,-3,\r\n")
  })

  test("เครื่องหมายคำพูดไม่ครบคู่ถูกปฏิเสธ", () => {
    assert.throws(() => parseCsv('a,"b\n'))
  })
})

describe("ตรวจไฟล์นำเข้า", () => {
  const header = "ชื่อสินค้า,หมวดหมู่,หน่วยนับ,จุดเตือนใกล้หมด,ราคาต่อหน่วย,บาร์โค้ด,ยอดตั้งต้น"

  test("รายงานเลขแถวที่ผิดตรงกับใน Excel", () => {
    const result = parseImport(`${header}\nก,ข,ชิ้น,0,1,,\n\n,ข,ชิ้น,-1,1,,1.5\n`)

    assert.equal(result.rows.length, 1)
    assert.deepEqual(
      result.errors.map((e) => e.line),
      [4],
    )
  })

  for (const [label, text] of [
    ["บาร์โค้ดซ้ำในไฟล์", `${header}\nก,ข,ชิ้น,0,1,885,\nค,ข,ชิ้น,0,1,885,`],
    ["มีคอลัมน์ SKU (ไฟล์ export)", `SKU,${header}\nSKU-1,ก,ข,ชิ้น,0,1,,`],
    ["ขาดคอลัมน์บังคับ", "ชื่อสินค้า\nก"],
    ["ไม่มีข้อมูล", header],
    ["เกิน 500 แถว", `${header}\n${"ก,ข,ชิ้น,0,1,,\n".repeat(501)}`],
  ]) {
    test(`ปฏิเสธ: ${label}`, () => {
      assert.ok(parseImport(text).errors.length > 0)
    })
  }

  test("คอลัมน์ว่างท้ายหัวตารางไม่ทำให้ไฟล์ถูกปฏิเสธ", () => {
    const result = parseImport(`${header},,\nก,ข,ชิ้น,0,1,,,,\n`)

    assert.deepEqual(result.errors, [])
    assert.equal(result.rows.length, 1)
  })

  test("ข้อมูลใต้คอลัมน์ที่ไม่มีหัวยังถูกปฏิเสธ", () => {
    const result = parseImport(`${header},,\nก,ข,ชิ้น,0,1,,,เกิน,\n`)

    assert.deepEqual(result.errors, [{ line: 2, message: "มีข้อมูลเกินจำนวนคอลัมน์" }])
  })

  test("ไฟล์ตัวอย่างที่ให้ดาวน์โหลดผ่านการตรวจ", async () => {
    const { readFile } = await import("node:fs/promises")
    const result = parseImport(await readFile("public/import-template.csv", "utf8"))

    assert.deepEqual(result.errors, [])
    assert.equal(result.rows.length, 1)
  })
})

describe("สแกน", () => {
  const products = [
    { id: "a", sku: "SKU-1001", barcode: "8850000000017" },
    { id: "b", sku: "SKU-1002", barcode: null },
  ]

  test("หาด้วยบาร์โค้ดหรือ SKU", () => {
    assert.equal(findByCode(products, "8850000000017")?.id, "a")
    assert.equal(findByCode(products, " sku-1002 ")?.id, "b")
    assert.equal(findByCode(products, "999"), undefined)
    assert.equal(findByCode(products, ""), undefined)
  })

  test("QR ของป้ายถอดด้วยตัวอ่านเดียวกับกล้องแล้วได้ SKU", () => {
    const { modules } = QRCode.create("SKU-1002")
    const scale = 4
    const margin = 4
    const size = (modules.size + margin * 2) * scale
    const pixels = new Uint8ClampedArray(size * size).fill(255)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const row = Math.floor(y / scale) - margin
        const column = Math.floor(x / scale) - margin
        const inside = row >= 0 && column >= 0 && row < modules.size && column < modules.size
        if (inside && modules.get(row, column)) pixels[y * size + x] = 0
      }
    }

    const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, size, size)))
    const text = new QRCodeReader().decode(bitmap).getText()

    assert.equal(findByCode(products, text)?.id, "b")
  })
})
