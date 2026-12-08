import type { Metadata } from "next"
import Form from "next/form"
import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatPrice } from "@/lib/format"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = { title: "สินค้า" }

export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">สินค้า</h1>
        <Link href="/products/new" className={buttonVariants({ size: "lg" })}>
          เพิ่มสินค้า
        </Link>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link href="/products/import" className="underline">
          นำเข้าจาก CSV
        </Link>
        <a href="/api/export/products" download className="underline">
          Export ยอดคงเหลือ
        </a>
        <Link href="/products/labels" className="underline">
          พิมพ์ป้าย QR ทั้งหมด
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function ProductList({ searchParams }: Pick<PageProps<"/products">, "searchParams">) {
  await connection()
  await requireSession()
  const { q } = await searchParams
  const query = typeof q === "string" ? q.trim() : ""

  const products = await prisma.product.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { sku: { contains: query, mode: "insensitive" } },
            { barcode: query },
          ],
        }
      : undefined,
    orderBy: { sku: "asc" },
  })

  return (
    <>
      <Form action="/products" className="flex gap-2">
        <Input
          key={query}
          type="search"
          name="q"
          defaultValue={query}
          placeholder="ค้นหาด้วยชื่อหรือ SKU"
          aria-label="ค้นหาด้วยชื่อหรือ SKU"
        />
        <Button type="submit" variant="outline">
          ค้นหา
        </Button>
      </Form>

      {products.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {query ? `ไม่พบสินค้าที่ตรงกับ “${query}”` : "ยังไม่มีสินค้า"}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="hidden sm:table-cell">SKU</TableHead>
              <TableHead>ชื่อสินค้า</TableHead>
              <TableHead className="hidden md:table-cell">หมวดหมู่</TableHead>
              <TableHead className="text-right">คงเหลือ</TableHead>
              <TableHead className="hidden text-right md:table-cell">ราคา (บาท)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => (
              <TableRow key={product.id}>
                <TableCell className="hidden sm:table-cell">{product.sku}</TableCell>
                <TableCell className="whitespace-normal">
                  <Link href={`/products/${product.id}`} className="font-medium underline">
                    {product.name}
                  </Link>
                  <span className="block text-xs text-muted-foreground sm:hidden">
                    {product.sku}
                  </span>
                </TableCell>
                <TableCell className="hidden md:table-cell">{product.category}</TableCell>
                <TableCell className="text-right">
                  {product.quantity.toLocaleString("th-TH")} {product.unit}
                </TableCell>
                <TableCell className="hidden text-right md:table-cell">
                  {formatPrice(product.price.toNumber())}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  )
}
