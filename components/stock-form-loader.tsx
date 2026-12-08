import { connection } from "next/server"
import type { StockFormState } from "@/app/stock/actions"
import { StockForm } from "@/components/stock-form"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"

type Props = {
  action: (state: StockFormState, formData: FormData) => Promise<StockFormState>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
  withDirection?: boolean
  noteLabel?: string
  submitLabel: string
}

export async function StockFormLoader({ searchParams, ...form }: Props) {
  await connection()
  await requireSession()
  const { product } = await searchParams
  const defaultTarget = typeof product === "string" ? product : ""

  const products = await prisma.product.findMany({
    select: { id: true, sku: true, barcode: true, name: true, quantity: true, unit: true },
    orderBy: { sku: "asc" },
  })

  return (
    <StockForm
      {...form}
      key={defaultTarget}
      target={{ name: "productId", label: "สินค้า", placeholder: "เลือกสินค้า" }}
      defaultTarget={defaultTarget}
      scanTargets={products.map(({ id, sku, barcode }) => ({ id, sku, barcode }))}
      options={products.map(({ id, sku, name, quantity, unit }) => ({
        id,
        label: `${sku} ${name} (คงเหลือ ${quantity.toLocaleString("th-TH")} ${unit})`,
      }))}
    />
  )
}
