import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { Suspense } from "react"
import { DeleteProductButton } from "@/components/delete-product-button"
import { buttonVariants } from "@/components/ui/button"
import { formatPrice } from "@/lib/format"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <>
      <Link href="/products" className="text-sm underline">
        ← กลับไปรายการสินค้า
      </Link>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <ProductDetail params={params} />
      </Suspense>
    </>
  )
}

async function ProductDetail({ params }: Pick<PageProps<"/products/[id]">, "params">) {
  await connection()
  await requireSession()
  const { id } = await params
  const product = await prisma.product.findUnique({ where: { id } })
  if (!product) notFound()

  const dateFormat = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  })

  const rows = [
    ["SKU", product.sku],
    ["บาร์โค้ด", product.barcode ?? "-"],
    ["หมวดหมู่", product.category],
    ["ยอดคงเหลือ", `${product.quantity.toLocaleString("th-TH")} ${product.unit}`],
    ["จุดเตือนใกล้หมด", `${product.reorderPoint.toLocaleString("th-TH")} ${product.unit}`],
    ["ราคาต่อหน่วย", `${formatPrice(product.price.toNumber())} บาท`],
    ["สร้างเมื่อ", dateFormat.format(product.createdAt)],
    ["แก้ไขล่าสุด", dateFormat.format(product.updatedAt)],
  ]

  return (
    <>
      <h1 className="text-2xl font-semibold">{product.name}</h1>
      <dl className="divide-y rounded-lg border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 p-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>
      <Link href={`/history?product=${product.id}`} className="text-sm underline">
        ดูประวัติความเคลื่อนไหว
      </Link>
      <Link href={`/products/labels?product=${product.id}`} className="text-sm underline">
        พิมพ์ป้าย QR
      </Link>
      <div className="flex flex-wrap gap-2">
        <Link href={`/stock/in?product=${product.id}`} className={buttonVariants({ size: "lg" })}>
          รับเข้า
        </Link>
        <Link href={`/stock/out?product=${product.id}`} className={buttonVariants({ size: "lg" })}>
          เบิกจ่าย
        </Link>
        <Link
          href={`/products/${product.id}/edit`}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          แก้ไข
        </Link>
        <DeleteProductButton key={product.id} id={product.id} name={product.name} />
      </div>
    </>
  )
}
