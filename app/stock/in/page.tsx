import type { Metadata } from "next"
import { Suspense } from "react"
import { stockInAction } from "@/app/stock/actions"
import { StockFormLoader } from "@/components/stock-form-loader"

export const metadata: Metadata = { title: "รับเข้า" }

export default function StockInPage({ searchParams }: PageProps<"/stock/in">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">รับสินค้าเข้า</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <StockFormLoader
          action={stockInAction}
          searchParams={searchParams}
          submitLabel="บันทึกรับเข้า"
        />
      </Suspense>
    </>
  )
}
