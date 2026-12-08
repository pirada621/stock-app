import { auth } from "@/lib/auth"
import { csvResponse } from "@/lib/csv"
import { historyWhere, readHistoryFilters } from "@/lib/history"
import { prisma } from "@/lib/prisma"
import { transactionTypes } from "@/lib/transaction-types"

// เวลาไทยรูปแบบ 2026-12-08 14:30 ที่ Excel อ่านเป็นวันที่ได้
const dateFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
})

// proxy ไม่ครอบ /api จึงต้องตรวจ session ที่นี่
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return new Response("กรุณาเข้าสู่ระบบ", { status: 401 })

  const params = Object.fromEntries(new URL(request.url).searchParams)
  const rows = await prisma.stockTransaction.findMany({
    where: historyWhere(readHistoryFilters(params)),
    include: {
      product: { select: { sku: true, name: true, unit: true } },
      user: { select: { name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  })

  return csvResponse("stock-history.csv", [
    ["วันเวลา", "SKU", "ชื่อสินค้า", "ประเภท", "จำนวน", "หน่วยนับ", "หมายเหตุ", "ผู้ทำรายการ"],
    ...rows.map((row) => [
      dateFormat.format(row.createdAt),
      row.product.sku,
      row.product.name,
      transactionTypes[row.type].label,
      // เครื่องหมายลบคือรายการที่ลดยอด รวมคอลัมน์นี้ได้ยอดสุทธิ
      row.quantity * transactionTypes[row.type].sign,
      row.product.unit,
      row.note,
      row.user?.name ?? null,
    ]),
  ])
}
