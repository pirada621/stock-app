export const MAX_QUANTITY = 2147483647
const MAX_NOTE_LENGTH = 500

// id ที่ระบบสร้างเป็นตัวอักษร ตัวเลข ขีดกลาง หรือขีดล่าง ค่ารูปแบบอื่นไม่ต้องส่งถึงฐานข้อมูล
export function isRecordId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value)
}

export type StockFormValues = { productId: string; quantity: string; note: string }
export type StockFormErrors = Partial<Record<keyof StockFormValues, string>>

export type StockInput = { productId: string; quantity: number; note: string | null }

type ValidationResult =
  { success: true; data: StockInput } | { success: false; errors: StockFormErrors }

export function readStockForm(formData: FormData): StockFormValues {
  const read = (field: string) => {
    const value = formData.get(field)
    return typeof value === "string" ? value.trim() : ""
  }
  return { productId: read("productId"), quantity: read("quantity"), note: read("note") }
}

function checkQuantity(value: string) {
  if (!value) return "กรุณากรอกจำนวน"
  if (value.startsWith("-")) return "จำนวนต้องมากกว่า 0"
  if (!/^\d+$/.test(value)) return "จำนวนต้องเป็นจำนวนเต็ม"
  if (Number(value) === 0) return "จำนวนต้องมากกว่า 0"
  if (Number(value) > MAX_QUANTITY) return "จำนวนมากเกินไป"
}

export function validateStock(values: StockFormValues): ValidationResult {
  const errors: StockFormErrors = {}

  if (!isRecordId(values.productId)) errors.productId = "กรุณาเลือกสินค้า"
  const quantityError = checkQuantity(values.quantity)
  if (quantityError) errors.quantity = quantityError
  if (values.note.length > MAX_NOTE_LENGTH) {
    errors.note = `หมายเหตุยาวเกิน ${MAX_NOTE_LENGTH} ตัวอักษร`
  }

  if (Object.keys(errors).length > 0) return { success: false, errors }

  return {
    success: true,
    data: {
      productId: values.productId,
      quantity: Number(values.quantity),
      note: values.note || null,
    },
  }
}
