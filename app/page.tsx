import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"
import { getDashboard } from "@/lib/dashboard"
import { requireSession } from "@/lib/session"

export default function DashboardPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">ภาพรวม</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <Dashboard />
      </Suspense>
    </>
  )
}

async function Dashboard() {
  await connection()
  await requireSession()
  const { productCount, lowStock, recent } = await getDashboard()

  const dateFormat = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  })

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/products" className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">รายการสินค้า</p>
          <p className="text-3xl font-semibold">{productCount.toLocaleString("th-TH")}</p>
        </Link>
        <a href="#low-stock" className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">สินค้าใกล้หมด</p>
          <p className={`text-3xl font-semibold ${lowStock.length > 0 ? "text-destructive" : ""}`}>
            {lowStock.length.toLocaleString("th-TH")}
          </p>
        </a>
      </div>

      <section id="low-stock" className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">สินค้าใกล้หมด</h2>
        {lowStock.length === 0 ? (
          <p className="text-muted-foreground">ไม่มีสินค้าใกล้หมด</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {lowStock.map((product) => (
              <li key={product.id} className="flex items-center justify-between gap-3 p-3">
                <div>
                  <Link href={`/products/${product.id}`} className="font-medium underline">
                    {product.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {product.sku} · จุดเตือน {product.reorderPoint.toLocaleString("th-TH")}
                  </p>
                </div>
                <p className="shrink-0 text-destructive">
                  เหลือ {product.quantity.toLocaleString("th-TH")} {product.unit}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">ความเคลื่อนไหวล่าสุด</h2>
        {recent.length === 0 ? (
          <p className="text-muted-foreground">ยังไม่มีความเคลื่อนไหว</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {recent.map((transaction) => (
              <li key={transaction.id} className="flex items-center justify-between gap-3 p-3">
                <div>
                  <p className="font-medium">{transaction.product.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {dateFormat.format(transaction.createdAt)}
                    {transaction.note && ` · ${transaction.note}`}
                  </p>
                </div>
                <p className="shrink-0">
                  {transaction.type === "IN" ? "รับเข้า +" : "เบิก −"}
                  {transaction.quantity.toLocaleString("th-TH")} {transaction.product.unit}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
