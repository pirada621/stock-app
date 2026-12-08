import { transactionTypes } from "@/lib/transaction-types"
import { isRecordId } from "@/lib/stock-validation"
import type { Prisma } from "@/src/generated/prisma/client"
import type { TransactionType } from "@/src/generated/prisma/enums"

export type HistoryFilters = { product: string; type: string; from: string; to: string }

type Params = { [key: string]: string | string[] | undefined }

const DAY = 24 * 60 * 60 * 1000

// วันที่ในฟอร์มเป็นวันตามเวลาไทย
function startOfDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return
  const date = new Date(`${value}T00:00:00+07:00`)
  return Number.isNaN(date.getTime()) ? undefined : date
}

// ค่าจาก URL ที่ผิดรูปแบบถูกทิ้ง ไม่ถือเป็น error
export function readHistoryFilters(params: Params): HistoryFilters {
  const read = (key: string) => {
    const value = params[key]
    return typeof value === "string" ? value : ""
  }
  const product = read("product")
  const type = read("type")
  const date = (key: string) => (startOfDay(read(key)) ? read(key) : "")

  return {
    product: isRecordId(product) ? product : "",
    type: Object.hasOwn(transactionTypes, type) ? type : "",
    from: date("from"),
    to: date("to"),
  }
}

export function historyWhere({
  product,
  type,
  from,
  to,
}: HistoryFilters): Prisma.StockTransactionWhereInput {
  const start = startOfDay(from)
  const end = startOfDay(to)
  return {
    productId: product || undefined,
    type: (type as TransactionType) || undefined,
    // รวมทั้งวันสุดท้าย
    createdAt: { gte: start, lt: end && new Date(end.getTime() + DAY) },
  }
}
