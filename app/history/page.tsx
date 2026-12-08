import type { Metadata } from "next"
import Form from "next/form"
import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { dateTimeFormat } from "@/lib/format"
import { historyWhere, readHistoryFilters } from "@/lib/history"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"
import { formatMovement, transactionTypes } from "@/lib/transaction-types"

export const metadata: Metadata = { title: "ประวัติ" }

const PAGE_SIZE = 50

const selectClass = "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"

export default function HistoryPage({ searchParams }: PageProps<"/history">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">ประวัติความเคลื่อนไหว</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <History searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function History({ searchParams }: Pick<PageProps<"/history">, "searchParams">) {
  await connection()
  await requireSession()
  const params = await searchParams
  const filters = readHistoryFilters(params)
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1)
  const where = historyWhere(filters)

  const [products, total, rows] = await Promise.all([
    prisma.product.findMany({
      select: { id: true, sku: true, name: true },
      orderBy: { sku: "asc" },
    }),
    prisma.stockTransaction.count({ where }),
    prisma.stockTransaction.findMany({
      where,
      include: {
        product: { select: { name: true, sku: true, unit: true } },
        user: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ])

  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
  const pageHref = (target: number) => `/history?${query}&page=${target}`
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <>
      <Form key={query.toString()} action="/history" className="grid grid-cols-2 gap-3">
        <div className="col-span-2 flex flex-col gap-1.5">
          <Label htmlFor="product">สินค้า</Label>
          <select
            id="product"
            name="product"
            defaultValue={filters.product}
            className={selectClass}
          >
            <option value="">ทุกสินค้า</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.sku} {product.name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2 flex flex-col gap-1.5">
          <Label htmlFor="type">ประเภท</Label>
          <select id="type" name="type" defaultValue={filters.type} className={selectClass}>
            <option value="">ทุกประเภท</option>
            {Object.entries(transactionTypes).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="from">ตั้งแต่วันที่</Label>
          <Input id="from" type="date" name="from" defaultValue={filters.from} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="to">ถึงวันที่</Label>
          <Input id="to" type="date" name="to" defaultValue={filters.to} />
        </div>
        <div className="col-span-2 flex gap-2">
          <Button type="submit">กรอง</Button>
          <Link href="/history" className={buttonVariants({ variant: "outline" })}>
            ล้างตัวกรอง
          </Link>
        </div>
      </Form>

      <div className="flex items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">พบ {total.toLocaleString("th-TH")} รายการ</p>
        <a href={`/api/export/transactions?${query}`} download className="underline">
          Export CSV
        </a>
      </div>

      {rows.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-3 p-3">
              <div>
                <Link href={`/products/${row.productId}`} className="font-medium underline">
                  {row.product.name}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {row.product.sku} · {dateTimeFormat.format(row.createdAt)} · โดย{" "}
                  {row.user?.name ?? "ไม่ระบุ"}
                </p>
                {row.note && <p className="text-xs break-words">{row.note}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p>
                  {formatMovement(row.type, row.quantity)} {row.product.unit}
                </p>
                {row.type === "OUT" && (
                  <Link href={`/stock/return?transaction=${row.id}`} className="text-sm underline">
                    รับคืน
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="เปลี่ยนหน้า" className="flex items-center gap-3">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "outline" })}>
              ก่อนหน้า
            </Link>
          )}
          <span className="text-sm">
            หน้า {page} จาก {pages}
          </span>
          {page < pages && (
            <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "outline" })}>
              ถัดไป
            </Link>
          )}
        </nav>
      )}
    </>
  )
}
