"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { after } from "next/server"
import { syncLowStockAlert } from "@/lib/low-stock-alert"
import { requireSession } from "@/lib/session"
import { adjustStock, returnStock, stockIn, stockOut, type StockResult } from "@/lib/stock"
import {
  readStockForm,
  validateAdjust,
  validateReturn,
  validateStock,
  type StockFormErrors,
  type StockFormValues,
} from "@/lib/stock-validation"

// server action ถูกเรียกตรงได้ ทุกตัวต้อง requireSession() ก่อนทำอย่างอื่น

export type StockFormState = {
  message?: string
  errors?: StockFormErrors
  values?: StockFormValues
}

type Validation<T> = { success: true; data: T } | { success: false; errors: StockFormErrors }
type MoveResult =
  { success: true; productId: string; decreased: boolean } | { success: false; message: string }

async function submit<T>(
  formData: FormData,
  validate: (values: StockFormValues) => Validation<T>,
  move: (data: T, userId: string) => Promise<MoveResult>,
): Promise<StockFormState> {
  const session = await requireSession()
  // type ไม่ได้บังคับค่าจริงที่ client ส่งมา
  if (!(formData instanceof FormData)) return { message: "ข้อมูลที่ส่งมาไม่ถูกต้อง" }
  const values = readStockForm(formData)
  const validation = validate(values)
  if (!validation.success) return { errors: validation.errors, values }

  let productId: string
  let decreased: boolean
  try {
    const result = await move(validation.data, session.user.id)
    if (!result.success) {
      // ยอดบนหน้าจออาจเก่า ให้โหลดใหม่
      revalidatePath("/stock", "layout")
      return { message: result.message, values }
    }
    productId = result.productId
    decreased = result.decreased
  } catch (error) {
    console.error(error)
    return { message: "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", values }
  }

  // ส่งหลังตอบผู้ใช้แล้ว อีเมลช้าหรือล้มไม่กระทบรายการที่บันทึกไป
  after(() => syncLowStockAlert(productId, decreased))
  revalidatePath("/products", "layout")
  redirect(`/products/${productId}`)
}

// รับเข้า เบิก และปรับยอดรู้ productId จากฟอร์มอยู่แล้ว
function forProduct<T extends { productId: string }>(
  run: (data: T & { userId: string }) => Promise<StockResult>,
  decreases: (data: T) => boolean,
) {
  return async (data: T, userId: string): Promise<MoveResult> => {
    const result = await run({ ...data, userId })
    return result.success
      ? { success: true, productId: data.productId, decreased: decreases(data) }
      : result
  }
}

export async function stockInAction(_state: StockFormState, formData: FormData) {
  return submit(
    formData,
    validateStock,
    forProduct(stockIn, () => false),
  )
}

export async function stockOutAction(_state: StockFormState, formData: FormData) {
  return submit(
    formData,
    validateStock,
    forProduct(stockOut, () => true),
  )
}

export async function adjustStockAction(_state: StockFormState, formData: FormData) {
  return submit(
    formData,
    validateAdjust,
    forProduct(adjustStock, (data) => data.direction === "out"),
  )
}

export async function returnStockAction(_state: StockFormState, formData: FormData) {
  return submit(formData, validateReturn, async (data, userId) => {
    const result = await returnStock({ ...data, userId })
    return result.success ? { ...result, decreased: false } : result
  })
}
