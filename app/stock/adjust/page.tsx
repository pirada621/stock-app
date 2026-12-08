import type { Metadata } from "next"
import { Suspense } from "react"
import { adjustStockAction } from "@/app/stock/actions"
import { StockFormLoader } from "@/components/stock-form-loader"

export const metadata: Metadata = { title: "ปรับยอด" }

export default function AdjustStockPage({ searchParams }: PageProps<"/stock/adjust">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">ปรับยอด</h1>
      <p className="text-sm text-muted-foreground">
        ใช้เมื่อยอดจริงไม่ตรงกับระบบ เช่น นับสต็อกแล้วของขาด เกิน หรือเสียหาย
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <StockFormLoader
          action={adjustStockAction}
          searchParams={searchParams}
          withDirection
          noteLabel="เหตุผล"
          submitLabel="บันทึกการปรับยอด"
        />
      </Suspense>
    </>
  )
}
