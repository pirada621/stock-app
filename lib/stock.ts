// ที่เดียวที่แก้ Product.quantity ได้
import { prisma } from "@/lib/prisma"
import { MAX_QUANTITY, type StockInput } from "@/lib/stock-validation"
import { TransactionType } from "@/src/generated/prisma/enums"

export type StockResult = { success: true } | { success: false; message: string }

// userId ต้องมาจาก session ฝั่ง server ห้ามรับจากฟอร์ม
export type StockMovement = StockInput & { userId: string }

const NOT_FOUND = "ไม่พบสินค้านี้ อาจถูกลบไปแล้ว"

export async function stockIn({
  productId,
  quantity,
  note,
  userId,
}: StockMovement): Promise<StockResult> {
  return prisma.$transaction(async (tx): Promise<StockResult> => {
    const { count } = await tx.product.updateMany({
      // กันยอดรวมเกินค่าที่ Int เก็บได้
      where: { id: productId, quantity: { lte: MAX_QUANTITY - quantity } },
      data: { quantity: { increment: quantity } },
    })

    if (count === 0) {
      const exists = await tx.product.count({ where: { id: productId } })
      return {
        success: false,
        message: exists ? "ยอดคงเหลือรวมจะมากเกินกว่าที่ระบบเก็บได้" : NOT_FOUND,
      }
    }

    await tx.stockTransaction.create({
      data: { productId, quantity, note, userId, type: TransactionType.IN },
    })
    return { success: true }
  })
}

export async function stockOut({
  productId,
  quantity,
  note,
  userId,
}: StockMovement): Promise<StockResult> {
  return prisma.$transaction(async (tx): Promise<StockResult> => {
    // เช็คยอดและหักในคำสั่งเดียว กันสองคำขอเบิกพร้อมกันจนยอดติดลบ
    const { count } = await tx.product.updateMany({
      where: { id: productId, quantity: { gte: quantity } },
      data: { quantity: { decrement: quantity } },
    })

    if (count === 0) {
      // อ่านยอดเพื่อแสดงข้อความเท่านั้น ไม่ได้ใช้ตัดสินว่าเบิกได้หรือไม่
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { quantity: true, unit: true },
      })
      return {
        success: false,
        message: product
          ? `ยอดคงเหลือไม่พอ มีอยู่ ${product.quantity.toLocaleString("th-TH")} ${product.unit}`
          : NOT_FOUND,
      }
    }

    await tx.stockTransaction.create({
      data: { productId, quantity, note, userId, type: TransactionType.OUT },
    })
    return { success: true }
  })
}
