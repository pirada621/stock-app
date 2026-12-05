"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import {
  readProductForm,
  validateProduct,
  type ProductFormErrors,
  type ProductFormValues,
} from "@/lib/product-validation"
import { requireSession } from "@/lib/session"

// server action ถูกเรียกตรงได้ ทุกตัวต้อง requireSession() ก่อนทำอย่างอื่น

export type ProductFormState = {
  message?: string
  errors?: ProductFormErrors
  values?: ProductFormValues
}

const SAVE_FAILED = "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"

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
    const [{ number }] = await prisma.$queryRaw<{ number: bigint }[]>`
      SELECT nextval('product_sku_seq') AS number
    `
    // ไม่ส่ง quantity สินค้าใหม่จึงเริ่มที่ 0 เสมอ
    const product = await prisma.product.create({
      data: { ...result.data, sku: `SKU-${number}` },
    })
    id = product.id
  } catch (error) {
    console.error(error)
    return { message: SAVE_FAILED, values }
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
  const result = validateProduct(values)
  if (!result.success) return { errors: result.errors, values }

  try {
    // result.data ไม่มี sku และ quantity จึงแก้สองค่านี้ไม่ได้
    const { count } = await prisma.product.updateMany({
      where: { id },
      data: result.data,
    })
    if (count === 0) return { message: "ไม่พบสินค้านี้ อาจถูกลบไปแล้ว", values }
  } catch (error) {
    console.error(error)
    return { message: SAVE_FAILED, values }
  }

  revalidatePath("/products")
  redirect(`/products/${id}`)
}

const HAS_TRANSACTIONS = "ลบไม่ได้ เพราะสินค้านี้มีรายการเคลื่อนไหวสต็อกแล้ว"

function countTransactions(productId: string) {
  return prisma.stockTransaction.count({ where: { productId } })
}

export async function deleteProduct(id: string): Promise<{ message: string }> {
  await requireSession()
  try {
    if ((await countTransactions(id)) > 0) return { message: HAS_TRANSACTIONS }
    await prisma.product.deleteMany({ where: { id } })
  } catch (error) {
    // อาจมีรายการเพิ่มเข้ามาระหว่างนับกับลบ foreign key จะกันไว้
    if ((await countTransactions(id)) > 0) return { message: HAS_TRANSACTIONS }
    console.error(error)
    return { message: "ลบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" }
  }

  revalidatePath("/products")
  redirect("/products")
}
