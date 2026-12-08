import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { Suspense } from "react"
import { updateProduct } from "@/app/products/actions"
import { ProductForm } from "@/components/product-form"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = { title: "แก้ไขสินค้า" }

export default function EditProductPage({ params }: PageProps<"/products/[id]/edit">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">แก้ไขสินค้า</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <EditProduct params={params} />
      </Suspense>
    </>
  )
}

async function EditProduct({ params }: Pick<PageProps<"/products/[id]/edit">, "params">) {
  await connection()
  await requireSession()
  const { id } = await params
  const product = await prisma.product.findUnique({ where: { id } })
  if (!product) notFound()

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {product.sku} · คงเหลือ {product.quantity.toLocaleString("th-TH")} {product.unit} (SKU
        และยอดคงเหลือแก้ที่หน้านี้ไม่ได้)
      </p>
      <ProductForm
        // สร้างฟอร์มใหม่หลังบันทึก เพื่อล้างค่าและข้อความ error เก่า
        key={`${product.id}-${product.updatedAt.getTime()}`}
        action={updateProduct.bind(null, product.id)}
        initialValues={{
          name: product.name,
          category: product.category,
          unit: product.unit,
          reorderPoint: String(product.reorderPoint),
          barcode: product.barcode ?? "",
          price: product.price.toFixed(2),
        }}
        cancelHref={`/products/${product.id}`}
      />
    </>
  )
}
