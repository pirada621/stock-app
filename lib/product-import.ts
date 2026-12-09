import { parseCsv } from "@/lib/csv"
import { validateProduct, type ProductData, type ProductFormValues } from "@/lib/product-validation"
import { MAX_QUANTITY } from "@/lib/stock-validation"

export const MAX_IMPORT_ROWS = 500

const columns = {
  ชื่อสินค้า: "name",
  หมวดหมู่: "category",
  หน่วยนับ: "unit",
  จุดเตือนใกล้หมด: "reorderPoint",
  ราคาต่อหน่วย: "price",
  บาร์โค้ด: "barcode",
  ยอดตั้งต้น: "quantity",
} as const

const optional = new Set(["บาร์โค้ด", "ยอดตั้งต้น"])

export type ImportRow = { line: number; data: ProductData; quantity: number }
export type ImportError = { line: number; message: string }
export type ImportResult = { rows: ImportRow[]; errors: ImportError[] }

const fail = (message: string): ImportResult => ({ rows: [], errors: [{ line: 1, message }] })

function checkQuantity(value: string) {
  if (!value) return
  if (!/^\d+$/.test(value)) return "ยอดตั้งต้นต้องเป็นจำนวนเต็มไม่ติดลบ"
  if (Number(value) > MAX_QUANTITY) return "ยอดตั้งต้นมากเกินไป"
}

export function parseImport(text: string): ImportResult {
  let table: string[][]
  try {
    table = parseCsv(text)
  } catch (error) {
    return fail((error as Error).message)
  }

  const header = (table[0] ?? []).map((name) => name.trim())
  // Excel มักเติมคอลัมน์ว่างท้ายแถว
  while (header.at(-1) === "") header.pop()
  const unknown = header.filter((name) => !Object.hasOwn(columns, name))
  if (unknown.length > 0) return fail(`ไม่รู้จักคอลัมน์: ${unknown.join(", ")}`)
  if (new Set(header).size !== header.length) return fail("มีชื่อคอลัมน์ซ้ำ")
  const missing = Object.keys(columns).filter(
    (name) => !optional.has(name) && !header.includes(name),
  )
  if (missing.length > 0) return fail(`ขาดคอลัมน์: ${missing.join(", ")}`)

  const lines = table
    .slice(1)
    .map((cells, index) => ({ cells, line: index + 2 }))
    .filter(({ cells }) => cells.some((cell) => cell.trim()))
  if (lines.length === 0) return fail("ไฟล์ไม่มีข้อมูลสินค้า")
  if (lines.length > MAX_IMPORT_ROWS) {
    return fail(`นำเข้าได้ครั้งละไม่เกิน ${MAX_IMPORT_ROWS} แถว`)
  }

  const result: ImportResult = { rows: [], errors: [] }
  const barcodes = new Set<string>()

  for (const { cells, line } of lines) {
    if (cells.slice(header.length).some((cell) => cell.trim())) {
      result.errors.push({ line, message: "มีข้อมูลเกินจำนวนคอลัมน์" })
      continue
    }
    const values = Object.fromEntries(
      Object.entries(columns).map(([name, key]) => {
        const index = header.indexOf(name)
        return [key, index < 0 ? "" : (cells[index] ?? "").trim()]
      }),
    ) as ProductFormValues & { quantity: string }

    const product = validateProduct(values)
    const messages = product.success ? [] : Object.values(product.errors)
    const quantityError = checkQuantity(values.quantity)
    if (quantityError) messages.push(quantityError)
    if (values.barcode) {
      if (barcodes.has(values.barcode)) messages.push("บาร์โค้ดซ้ำกับแถวก่อนหน้า")
      barcodes.add(values.barcode)
    }

    if (messages.length > 0 || !product.success) {
      result.errors.push({ line, message: messages.join(", ") })
    } else {
      result.rows.push({ line, data: product.data, quantity: Number(values.quantity || 0) })
    }
  }
  return result
}
