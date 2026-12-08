"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { nextSku } from "@/lib/product-create"
import { parseImport, type ImportError, type ImportRow } from "@/lib/product-import"
import { requireSession } from "@/lib/session"
import { recordStockIn } from "@/lib/stock"

// server action ถูกเรียกตรงได้ ทุกตัวต้อง requireSession() ก่อนทำอย่างอื่น

const MAX_BYTES = 500_000

export type ImportState = {
  message?: string
  errors?: ImportError[]
  // มีเมื่อไฟล์ผ่านการตรวจทุกแถว รอยืนยัน
  preview?: { csv: string; rows: ImportRow[] }
}

async function readFile(formData: FormData): Promise<{ csv: string } | { message: string }> {
  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) return { message: "กรุณาเลือกไฟล์ CSV" }
  if (file.size > MAX_BYTES) return { message: "ไฟล์ใหญ่เกิน 500 KB" }
  try {
    return { csv: new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()) }
  } catch {
    return { message: "อ่านไฟล์ไม่ได้ กรุณาบันทึกเป็น “CSV UTF-8” แล้วลองใหม่" }
  }
}

async function check(csv: string) {
  const parsed = parseImport(csv)
  const barcodes = parsed.rows.flatMap((row) => row.data.barcode ?? [])
  if (barcodes.length > 0) {
    const used = await prisma.product.findMany({
      where: { barcode: { in: barcodes } },
      select: { barcode: true, sku: true },
    })
    for (const { barcode, sku } of used) {
      const row = parsed.rows.find((item) => item.data.barcode === barcode)
      if (row) parsed.errors.push({ line: row.line, message: `บาร์โค้ดนี้ใช้กับ ${sku} แล้ว` })
    }
  }
  parsed.errors.sort((a, b) => a.line - b.line)
  return parsed
}

export async function importProducts(
  _state: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const session = await requireSession()
  if (!(formData instanceof FormData)) return { message: "ข้อมูลที่ส่งมาไม่ถูกต้อง" }

  const confirmed = formData.get("csv")
  const source = typeof confirmed === "string" ? { csv: confirmed } : await readFile(formData)
  if ("message" in source) return source
  if (source.csv.length > MAX_BYTES) return { message: "ไฟล์ใหญ่เกิน 500 KB" }

  try {
    // ตรวจซ้ำตอนยืนยัน เพราะค่าที่ส่งกลับมาถูกแก้ได้
    const { rows, errors } = await check(source.csv)
    if (errors.length > 0) return { errors }
    if (typeof confirmed !== "string") return { preview: { csv: source.csv, rows } }

    // ทั้งไฟล์อยู่ใน transaction เดียว แถวใดล้มจะไม่มีอะไรถูกบันทึก
    await prisma.$transaction(
      async (tx) => {
        for (const { data, quantity } of rows) {
          const product = await tx.product.create({ data: { ...data, sku: await nextSku(tx) } })
          if (quantity > 0) {
            await recordStockIn(tx, {
              productId: product.id,
              quantity,
              note: "ยอดตั้งต้นจากการนำเข้า CSV",
              userId: session.user.id,
            })
          }
        }
      },
      { timeout: 60_000 },
    )
  } catch (error) {
    console.error(error)
    return { message: "นำเข้าไม่สำเร็จ ไม่มีข้อมูลถูกบันทึก กรุณาลองใหม่อีกครั้ง" }
  }

  revalidatePath("/products", "layout")
  redirect("/products")
}
