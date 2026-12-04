import type { Metadata } from "next"
import { Suspense } from "react"
import { stockOutAction } from "@/app/stock/actions"
import { StockFormLoader } from "@/components/stock-form-loader"

export const metadata: Metadata = { title: "เบิกจ่าย" }

export default function StockOutPage({ searchParams }: PageProps<"/stock/out">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">เบิกจ่ายสินค้า</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <StockFormLoader
          action={stockOutAction}
          searchParams={searchParams}
          submitLabel="บันทึกเบิกจ่าย"
        />
      </Suspense>
    </>
  )
}
