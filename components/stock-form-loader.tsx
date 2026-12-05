import { connection } from "next/server"
import type { StockFormState } from "@/app/stock/actions"
import { StockForm } from "@/components/stock-form"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"

type Props = {
  action: (state: StockFormState, formData: FormData) => Promise<StockFormState>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
  submitLabel: string
}

export async function StockFormLoader({ action, searchParams, submitLabel }: Props) {
  await connection()
  await requireSession()
  const { product } = await searchParams
  const defaultProductId = typeof product === "string" ? product : ""

  const products = await prisma.product.findMany({
    select: { id: true, sku: true, name: true, quantity: true, unit: true },
    orderBy: { sku: "asc" },
  })

  return (
    <StockForm
      key={defaultProductId}
      action={action}
      submitLabel={submitLabel}
      defaultProductId={defaultProductId}
      products={products.map(({ id, sku, name, quantity, unit }) => ({
        id,
        label: `${sku} ${name} (คงเหลือ ${quantity.toLocaleString("th-TH")} ${unit})`,
      }))}
    />
  )
}
