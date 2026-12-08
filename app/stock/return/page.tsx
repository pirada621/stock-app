import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { returnStockAction } from "@/app/stock/actions"
import { StockForm } from "@/components/stock-form"
import { dateTimeFormat } from "@/lib/format"
import { getReturnableIssues } from "@/lib/returns"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = { title: "รับคืน" }

export default function ReturnStockPage({ searchParams }: PageProps<"/stock/return">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">รับคืน</h1>
      <p className="text-sm text-muted-foreground">เลือกรายการเบิกเดิม คืนได้ไม่เกินจำนวนที่เบิกลบที่คืนแล้ว</p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <ReturnForm searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function ReturnForm({ searchParams }: Pick<PageProps<"/stock/return">, "searchParams">) {
  await connection()
  await requireSession()
  const { transaction } = await searchParams
  const selected = typeof transaction === "string" ? transaction : ""
  const issues = await getReturnableIssues(selected)

  if (issues.length === 0) {
    return <p className="text-muted-foreground">ไม่มีรายการเบิกที่รับคืนได้</p>
  }

  return (
    <StockForm
      key={selected}
      action={returnStockAction}
      target={{ name: "transactionId", label: "รายการเบิก", placeholder: "เลือกรายการเบิก" }}
      defaultTarget={selected}
      submitLabel="บันทึกรับคืน"
      options={issues.map(({ id, createdAt, product, remaining }) => ({
        id,
        label: `${dateTimeFormat.format(createdAt)} ${product.name} คืนได้ ${remaining.toLocaleString("th-TH")} ${product.unit}`,
      }))}
    />
  )
}
