"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { after } from "next/server"
import { syncLowStockAlert } from "@/lib/low-stock-alert"
import { prisma } from "@/lib/prisma"
import { nextSku } from "@/lib/product-create"
import {
  readProductForm,
  validateProduct,
  type ProductFormErrors,
  type ProductFormValues,
} from "@/lib/product-validation"
import { requireSession } from "@/lib/session"
import { isRecordId } from "@/lib/stock-validation"

// server action ถูกเรียกตรงได้ ทุกตัวต้อง requireSession() ก่อนทำอย่างอื่น

export type ProductFormState = {
  message?: string
  errors?: ProductFormErrors
  values?: ProductFormValues
}

const SAVE_FAILED = "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"
const NOT_FOUND = "ไม่พบสินค้านี้ อาจถูกลบไปแล้ว"

// P2002 คือชน unique ค่าเดียวที่ผู้ใช้กรอกเองและต้องไม่ซ้ำคือบาร์โค้ด
function saveError(error: unknown, values: ProductFormValues): ProductFormState {
  if ((error as { code?: string }).code === "P2002" && values.barcode) {
    return { errors: { barcode: "บาร์โค้ดนี้ใช้กับสินค้าอื่นแล้ว" }, values }
  }
  console.error(error)
  return { message: SAVE_FAILED, values }
}

// type ไม่ได้บังคับค่าจริง ถ้า id เป็น undefined หรือ object เงื่อนไข where จะโดนสินค้าหลายรายการ
function isProductId(id: unknown): id is string {
  return isRecordId(id)
}

export async function createProduct(
  _state: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireSession()
  const values = readProductForm(formData)
  const result = validateProduct(values)
  if (!result.success) return { errors: result.errors, values }

  let id: string
  try {
    // ไม่ส่ง quantity สินค้าใหม่จึงเริ่มที่ 0 เสมอ
    const product = await prisma.product.create({
      data: { ...result.data, sku: await nextSku(prisma) },
    })
    id = product.id
  } catch (error) {
    return saveError(error, values)
  }

  revalidatePath("/products")
  redirect(`/products/${id}`)
}

export async function updateProduct(
  id: string,
  _state: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireSession()
  const values = readProductForm(formData)
  if (!isProductId(id)) return { message: NOT_FOUND, values }
  const result = validateProduct(values)
  if (!result.success) return { errors: result.errors, values }

  try {
    // result.data ไม่มี sku และ quantity จึงแก้สองค่านี้ไม่ได้
    const { count } = await prisma.product.updateMany({
      where: { id },
      data: result.data,
    })
    if (count === 0) return { message: NOT_FOUND, values }
  } catch (error) {
    return saveError(error, values)
  }

  // จุดเตือนอาจถูกลดลง ให้พร้อมแจ้งเตือนรอบใหม่
  after(() => syncLowStockAlert(id, false))

  revalidatePath("/products")
  redirect(`/products/${id}`)
}

const HAS_TRANSACTIONS = "ลบไม่ได้ เพราะสินค้านี้มีรายการเคลื่อนไหวสต็อกแล้ว"

function countTransactions(productId: string) {
  return prisma.stockTransaction.count({ where: { productId } })
}

export async function deleteProduct(id: string): Promise<{ message: string }> {
  await requireSession()
  if (!isProductId(id)) return { message: NOT_FOUND }
  try {
    if ((await countTransactions(id)) > 0) return { message: HAS_TRANSACTIONS }
    await prisma.product.deleteMany({ where: { id } })
  } catch (error) {
    console.error(error)
    // อาจมีรายการเพิ่มเข้ามาระหว่างนับกับลบ foreign key จะกันไว้
    // การนับซ้ำอาจล้มได้อีกถ้าฐานข้อมูลล่ม
    const count = await countTransactions(id).catch(() => 0)
    if (count > 0) return { message: HAS_TRANSACTIONS }
    return { message: "ลบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" }
  }

  revalidatePath("/products")
  redirect("/products")
}
