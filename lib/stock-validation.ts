export const MAX_QUANTITY = 2147483647
const MAX_NOTE_LENGTH = 500

// id ที่ระบบสร้างเป็นตัวอักษร ตัวเลข ขีดกลาง หรือขีดล่าง ค่ารูปแบบอื่นไม่ต้องส่งถึงฐานข้อมูล
export function isRecordId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value)
}

export type StockFormValues = {
  productId: string
  // สองช่องนี้มีเฉพาะฟอร์มรับคืนและปรับยอด
  transactionId?: string
  direction?: string
  quantity: string
  note: string
}
export type StockFormErrors = Partial<Record<keyof StockFormValues, string>>

export type StockInput = { productId: string; quantity: number; note: string | null }
export type AdjustInput = StockInput & { direction: "in" | "out"; note: string }
export type ReturnInput = { transactionId: string; quantity: number; note: string | null }

type ValidationResult<T> = { success: true; data: T } | { success: false; errors: StockFormErrors }

// ฟอร์มรับเข้า เบิก ปรับยอด และรับคืนใช้ตัวอ่านเดียวกัน
export function readStockForm(formData: FormData): StockFormValues {
  const read = (field: string) => {
    const value = formData.get(field)
    return typeof value === "string" ? value.trim() : ""
  }
  const values: StockFormValues = {
    productId: read("productId"),
    quantity: read("quantity"),
    note: read("note"),
  }
  for (const field of ["transactionId", "direction"] as const) {
    if (formData.has(field)) values[field] = read(field)
  }
  return values
}

function checkQuantity(value: string) {
  if (!value) return "กรุณากรอกจำนวน"
  if (value.startsWith("-")) return "จำนวนต้องมากกว่า 0"
  if (!/^\d+$/.test(value)) return "จำนวนต้องเป็นจำนวนเต็ม"
  if (Number(value) === 0) return "จำนวนต้องมากกว่า 0"
  if (Number(value) > MAX_QUANTITY) return "จำนวนมากเกินไป"
}

function checkCommon(values: Pick<StockFormValues, "quantity" | "note">) {
  const errors: StockFormErrors = {}
  const quantityError = checkQuantity(values.quantity)
  if (quantityError) errors.quantity = quantityError
  if (values.note.length > MAX_NOTE_LENGTH) {
    errors.note = `หมายเหตุยาวเกิน ${MAX_NOTE_LENGTH} ตัวอักษร`
  }
  return errors
}

function result<T>(errors: StockFormErrors, data: () => T): ValidationResult<T> {
  if (Object.keys(errors).length > 0) return { success: false, errors }
  return { success: true, data: data() }
}

export function validateStock(
  values: Pick<StockFormValues, "productId" | "quantity" | "note">,
): ValidationResult<StockInput> {
  const errors = checkCommon(values)
  if (!isRecordId(values.productId)) errors.productId = "กรุณาเลือกสินค้า"

  return result(errors, () => ({
    productId: values.productId,
    quantity: Number(values.quantity),
    note: values.note || null,
  }))
}

export function validateAdjust(
  values: Pick<StockFormValues, "productId" | "direction" | "quantity" | "note">,
): ValidationResult<AdjustInput> {
  const errors = checkCommon(values)
  if (!isRecordId(values.productId)) errors.productId = "กรุณาเลือกสินค้า"
  if (values.direction !== "in" && values.direction !== "out") {
    errors.direction = "กรุณาเลือกว่าจะเพิ่มหรือลดยอด"
  }
  if (!values.note) errors.note = "กรุณากรอกเหตุผลที่ปรับยอด"

  return result(errors, () => ({
    productId: values.productId,
    direction: values.direction as "in" | "out",
    quantity: Number(values.quantity),
    note: values.note,
  }))
}

export function validateReturn(
  values: Pick<StockFormValues, "transactionId" | "quantity" | "note">,
): ValidationResult<ReturnInput> {
  const errors = checkCommon(values)
  const transactionId = values.transactionId ?? ""
  if (!isRecordId(transactionId)) errors.transactionId = "กรุณาเลือกรายการเบิก"

  return result(errors, () => ({
    transactionId,
    quantity: Number(values.quantity),
    note: values.note || null,
  }))
}
