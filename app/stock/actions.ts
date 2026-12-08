"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requireSession } from "@/lib/session"
import { stockIn, stockOut } from "@/lib/stock"
import {
  readStockForm,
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

async function submit(move: typeof stockIn, formData: FormData): Promise<StockFormState> {
  const session = await requireSession()
  // type ไม่ได้บังคับค่าจริงที่ client ส่งมา
  if (!(formData instanceof FormData)) return { message: "ข้อมูลที่ส่งมาไม่ถูกต้อง" }
  const values = readStockForm(formData)
  const validation = validateStock(values)
  if (!validation.success) return { errors: validation.errors, values }

  try {
    const result = await move({ ...validation.data, userId: session.user.id })
    if (!result.success) {
      // ยอดบนหน้าจออาจเก่า ให้โหลดใหม่
      revalidatePath("/stock", "layout")
      return { message: result.message, values }
    }
  } catch (error) {
    console.error(error)
    return { message: "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", values }
  }

  revalidatePath("/products", "layout")
  redirect(`/products/${validation.data.productId}`)
}

export async function stockInAction(_state: StockFormState, formData: FormData) {
  return submit(stockIn, formData)
}

export async function stockOutAction(_state: StockFormState, formData: FormData) {
  return submit(stockOut, formData)
}
