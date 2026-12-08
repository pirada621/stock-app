// ที่เดียวที่แก้ Product.quantity ได้
import { prisma } from "@/lib/prisma"
import {
  MAX_QUANTITY,
  type AdjustInput,
  type ReturnInput,
  type StockInput,
} from "@/lib/stock-validation"
import type { Prisma } from "@/src/generated/prisma/client"
import { TransactionType } from "@/src/generated/prisma/enums"

type Failure = { success: false; message: string }
export type StockResult = { success: true } | Failure

// userId ต้องมาจาก session ฝั่ง server ห้ามรับจากฟอร์ม
export type StockMovement = StockInput & { userId: string }

const NOT_FOUND = "ไม่พบสินค้านี้ อาจถูกลบไปแล้ว"

async function increase(
  tx: Prisma.TransactionClient,
  productId: string,
  quantity: number,
): Promise<Failure | undefined> {
  const { count } = await tx.product.updateMany({
    // กันยอดรวมเกินค่าที่ Int เก็บได้
    where: { id: productId, quantity: { lte: MAX_QUANTITY - quantity } },
    data: { quantity: { increment: quantity } },
  })
  if (count > 0) return

  const exists = await tx.product.count({ where: { id: productId } })
  return {
    success: false,
    message: exists ? "ยอดคงเหลือรวมจะมากเกินกว่าที่ระบบเก็บได้" : NOT_FOUND,
  }
}

async function decrease(
  tx: Prisma.TransactionClient,
  productId: string,
  quantity: number,
): Promise<Failure | undefined> {
  // เช็คยอดและหักในคำสั่งเดียว กันสองคำขอเบิกพร้อมกันจนยอดติดลบ
  const { count } = await tx.product.updateMany({
    where: { id: productId, quantity: { gte: quantity } },
    data: { quantity: { decrement: quantity } },
  })
  if (count > 0) return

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

async function record(
  tx: Prisma.TransactionClient,
  change: typeof increase,
  type: TransactionType,
  { productId, quantity, note, userId }: StockMovement,
): Promise<StockResult> {
  const failure = await change(tx, productId, quantity)
  if (failure) return failure

  await tx.stockTransaction.create({ data: { productId, quantity, note, userId, type } })
  return { success: true }
}

function move(change: typeof increase, type: TransactionType, movement: StockMovement) {
  return prisma.$transaction((tx) => record(tx, change, type, movement))
}

// รับเข้าภายใน transaction ของผู้เรียก ใช้ตอนนำเข้าสินค้า ล้มเหลวจะโยนเพื่อให้ย้อนทั้งชุด
export async function recordStockIn(tx: Prisma.TransactionClient, movement: StockMovement) {
  const result = await record(tx, increase, TransactionType.IN, movement)
  if (!result.success) throw new Error(result.message)
}

export function stockIn(movement: StockMovement) {
  return move(increase, TransactionType.IN, movement)
}

export function stockOut(movement: StockMovement) {
  return move(decrease, TransactionType.OUT, movement)
}

export function adjustStock({ direction, ...movement }: AdjustInput & { userId: string }) {
  return direction === "in"
    ? move(increase, TransactionType.ADJUST_IN, movement)
    : move(decrease, TransactionType.ADJUST_OUT, movement)
}

// โยนเพื่อให้ transaction ย้อนยอดที่เพิ่มไปแล้ว
class ReturnRejected extends Error {}

export type ReturnResult = { success: true; productId: string } | Failure

export async function returnStock({
  transactionId,
  quantity,
  note,
  userId,
}: ReturnInput & { userId: string }): Promise<ReturnResult> {
  try {
    return await prisma.$transaction(async (tx): Promise<ReturnResult> => {
      // รายการเดิมแก้ไม่ได้ จึงอ่านก่อนล็อกได้
      const issue = await tx.stockTransaction.findUnique({ where: { id: transactionId } })
      if (!issue || issue.type !== TransactionType.OUT) {
        return { success: false, message: "ไม่พบรายการเบิกนี้" }
      }

      // update นี้ล็อกแถวสินค้า คำขอคืนที่เข้ามาพร้อมกันต้องรอ จึงเห็นยอดคืนล่าสุดในบรรทัดถัดไป
      // ห้ามย้ายการรวมยอดคืนขึ้นไปไว้ก่อนบรรทัดนี้
      const failure = await increase(tx, issue.productId, quantity)
      if (failure) return failure

      const { _sum } = await tx.stockTransaction.aggregate({
        where: { returnOfId: transactionId },
        _sum: { quantity: true },
      })
      const remaining = issue.quantity - (_sum.quantity ?? 0)
      if (quantity > remaining) {
        throw new ReturnRejected(
          remaining > 0
            ? `คืนได้อีกไม่เกิน ${remaining.toLocaleString("th-TH")}`
            : "รายการเบิกนี้รับคืนครบแล้ว",
        )
      }

      await tx.stockTransaction.create({
        data: {
          productId: issue.productId,
          quantity,
          note,
          userId,
          type: TransactionType.RETURN,
          returnOfId: transactionId,
        },
      })
      return { success: true, productId: issue.productId }
    })
  } catch (error) {
    if (error instanceof ReturnRejected) return { success: false, message: error.message }
    throw error
  }
}
