import { prisma } from "@/lib/prisma"
import { TransactionType } from "@/src/generated/prisma/enums"

const RECENT = 200

const query = {
  include: {
    product: { select: { name: true, unit: true } },
    returns: { select: { quantity: true } },
  },
} as const

// รายการเบิกที่ยังคืนไม่ครบ ค่าที่ได้ใช้แสดงผลเท่านั้น returnStock ตรวจยอดซ้ำตอนบันทึก
export async function getReturnableIssues(selectedId: string) {
  const issues = await prisma.stockTransaction.findMany({
    ...query,
    where: { type: TransactionType.OUT },
    orderBy: { createdAt: "desc" },
    take: RECENT,
  })

  // รายการที่เลือกจากหน้าประวัติอาจเก่ากว่ารายการล่าสุด
  if (selectedId && !issues.some((issue) => issue.id === selectedId)) {
    const selected = await prisma.stockTransaction.findFirst({
      ...query,
      where: { id: selectedId, type: TransactionType.OUT },
    })
    if (selected) issues.push(selected)
  }

  return issues
    .map(({ returns, ...issue }) => ({
      ...issue,
      remaining: issue.quantity - returns.reduce((sum, row) => sum + row.quantity, 0),
    }))
    .filter((issue) => issue.remaining > 0)
}
