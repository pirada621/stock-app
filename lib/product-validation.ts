const MAX_TEXT_LENGTH = 200
const MAX_INT = 2147483647

export const productFields = [
  "name",
  "category",
  "unit",
  "reorderPoint",
  "price",
  "barcode",
] as const

export type ProductField = (typeof productFields)[number]
export type ProductFormValues = Record<ProductField, string>
export type ProductFormErrors = Partial<Record<ProductField, string>>

export type ProductData = {
  name: string
  category: string
  unit: string
  reorderPoint: number
  price: string
  barcode: string | null
}

type ValidationResult =
  { success: true; data: ProductData } | { success: false; errors: ProductFormErrors }

// อ่านเฉพาะฟิลด์ที่แก้ได้ ค่าอื่นที่ส่งมา เช่น sku หรือ quantity ถูกทิ้ง
export function readProductForm(formData: FormData): ProductFormValues {
  return Object.fromEntries(
    productFields.map((field) => {
      const value = formData.get(field)
      return [field, typeof value === "string" ? value.trim() : ""]
    }),
  ) as ProductFormValues
}

function checkText(value: string, label: string) {
  if (!value) return `กรุณากรอก${label}`
  if (value.length > MAX_TEXT_LENGTH) return `${label}ยาวเกิน ${MAX_TEXT_LENGTH} ตัวอักษร`
}

function checkReorderPoint(value: string) {
  if (!value) return "กรุณากรอกจุดเตือนใกล้หมด"
  if (value.startsWith("-")) return "จุดเตือนใกล้หมดต้องไม่ติดลบ"
  if (!/^\d+$/.test(value)) return "จุดเตือนใกล้หมดต้องเป็นจำนวนเต็ม"
  if (Number(value) > MAX_INT) return "จุดเตือนใกล้หมดมีค่ามากเกินไป"
}

function checkPrice(value: string) {
  if (!value) return "กรุณากรอกราคาต่อหน่วย"
  if (value.startsWith("-")) return "ราคาต่อหน่วยต้องไม่ติดลบ"
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return "ราคาต้องเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง"
  // Decimal(12,2) เก็บเลขหน้าจุดได้ไม่เกิน 10 หลัก
  if (Number(value) >= 1e10) return "ราคาต่อหน่วยมีค่ามากเกินไป"
}

// ไม่บังคับ ห้ามขึ้นต้นด้วย SKU- เพราะจะสแกนแล้วสับสนกับ QR ของสินค้าอื่น
function checkBarcode(value: string) {
  if (!value) return
  if (!/^[!-~]{1,64}$/.test(value)) {
    return "บาร์โค้ดใช้ตัวอักษรอังกฤษ ตัวเลข หรือสัญลักษณ์ ไม่เว้นวรรค ไม่เกิน 64 ตัว"
  }
  // Excel เปลี่ยนเลขยาวเป็น 8.85001E+12 ซึ่งหลักท้ายหายไปแล้ว
  if (/^\d(\.\d+)?E\+\d+$/i.test(value)) {
    return "บาร์โค้ดเป็นเลขยกกำลัง ให้ตั้งคอลัมน์เป็นข้อความแล้วกรอกใหม่"
  }
  if (value.toUpperCase().startsWith("SKU-")) return "บาร์โค้ดห้ามขึ้นต้นด้วย SKU-"
}

export function validateProduct(values: ProductFormValues): ValidationResult {
  const checks: Record<ProductField, string | undefined> = {
    name: checkText(values.name, "ชื่อสินค้า"),
    category: checkText(values.category, "หมวดหมู่"),
    unit: checkText(values.unit, "หน่วยนับ"),
    reorderPoint: checkReorderPoint(values.reorderPoint),
    price: checkPrice(values.price),
    barcode: checkBarcode(values.barcode),
  }

  const errors: ProductFormErrors = Object.fromEntries(
    Object.entries(checks).filter(([, message]) => message),
  )

  if (Object.keys(errors).length > 0) {
    return { success: false, errors }
  }

  return {
    success: true,
    data: {
      name: values.name,
      category: values.category,
      unit: values.unit,
      reorderPoint: Number(values.reorderPoint),
      price: values.price,
      barcode: values.barcode || null,
    },
  }
}
