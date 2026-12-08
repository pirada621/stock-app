import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"
import { buttonVariants } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getMovementReport } from "@/lib/report"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = { title: "รายงาน" }

const periods = [7, 30, 90]

export default function ReportsPage({ searchParams }: PageProps<"/reports">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">รายงานความเคลื่อนไหว</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <Report searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Report({ searchParams }: Pick<PageProps<"/reports">, "searchParams">) {
  await connection()
  await requireSession()
  const { days } = await searchParams
  const selected = periods.includes(Number(days)) ? Number(days) : 30
  const rows = await getMovementReport(selected)

  return (
    <>
      <div className="flex gap-2">
        {periods.map((period) => (
          <Link
            key={period}
            href={`/reports?days=${period}`}
            aria-current={period === selected ? "page" : undefined}
            className={buttonVariants({ variant: period === selected ? "default" : "outline" })}
          >
            {period} วัน
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">ยังไม่มีสินค้า</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>สินค้า</TableHead>
              <TableHead className="text-right">รับเข้า</TableHead>
              <TableHead className="text-right">เบิก</TableHead>
              <TableHead className="text-right">คืน</TableHead>
              <TableHead className="text-right">ปรับ</TableHead>
              <TableHead className="text-right">คงเหลือ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-normal">
                  <Link href={`/products/${row.id}`} className="font-medium underline">
                    {row.name}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {row.sku} · {row.unit}
                  </span>
                </TableCell>
                <TableCell className="text-right">{row.received.toLocaleString("th-TH")}</TableCell>
                <TableCell className="text-right">{row.issued.toLocaleString("th-TH")}</TableCell>
                <TableCell className="text-right">{row.returned.toLocaleString("th-TH")}</TableCell>
                <TableCell className="text-right">{row.adjusted.toLocaleString("th-TH")}</TableCell>
                <TableCell className="text-right">{row.quantity.toLocaleString("th-TH")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  )
}
