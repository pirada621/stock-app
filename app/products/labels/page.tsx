import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import QRCode from "qrcode"
import { Suspense } from "react"
import { PrintButton } from "@/app/products/labels/print-button"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"
import { isRecordId } from "@/lib/stock-validation"

export const metadata: Metadata = { title: "ป้าย QR" }

export default function LabelsPage({ searchParams }: PageProps<"/products/labels">) {
  return (
    <>
      <Link href="/products" className="text-sm underline print:hidden">
        ← กลับไปรายการสินค้า
      </Link>
      <h1 className="text-2xl font-semibold print:hidden">ป้าย QR</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <Labels searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Labels({ searchParams }: Pick<PageProps<"/products/labels">, "searchParams">) {
  await connection()
  await requireSession()
  const { product } = await searchParams

  const products = await prisma.product.findMany({
    where: isRecordId(product) ? { id: product } : undefined,
    select: { id: true, sku: true, name: true },
    orderBy: { sku: "asc" },
  })
  if (products.length === 0) return <p className="text-muted-foreground">ไม่พบสินค้า</p>

  const labels = await Promise.all(
    products.map(async (item) => ({
      ...item,
      qr: await QRCode.toDataURL(item.sku, { margin: 1, width: 240 }),
    })),
  )

  return (
    <>
      <PrintButton />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3">
        {labels.map((label) => (
          <li
            key={label.id}
            className="flex break-inside-avoid flex-col items-center rounded-lg border p-3 text-center"
          >
            {/* รูปเป็น data URL ที่สร้างบน server ไม่ต้องผ่าน next/image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={label.qr} alt={`QR ของ ${label.sku}`} className="size-32" />
            <p className="font-semibold">{label.sku}</p>
            <p className="text-xs break-words">{label.name}</p>
          </li>
        ))}
      </ul>
    </>
  )
}
