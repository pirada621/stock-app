import type { TransactionType } from "@/src/generated/prisma/enums"

// sign บอกว่ารายการเพิ่มหรือลดยอดคงเหลือ
export const transactionTypes: Record<TransactionType, { label: string; sign: 1 | -1 }> = {
  IN: { label: "รับเข้า", sign: 1 },
  OUT: { label: "เบิก", sign: -1 },
  RETURN: { label: "รับคืน", sign: 1 },
  ADJUST_IN: { label: "ปรับยอดเพิ่ม", sign: 1 },
  ADJUST_OUT: { label: "ปรับยอดลด", sign: -1 },
}

export function formatMovement(type: TransactionType, quantity: number) {
  const { label, sign } = transactionTypes[type]
  return `${label} ${sign > 0 ? "+" : "−"}${quantity.toLocaleString("th-TH")}`
}
