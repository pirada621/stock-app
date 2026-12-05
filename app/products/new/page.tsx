import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { createProduct } from "@/app/products/actions"
import { ProductForm } from "@/components/product-form"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = { title: "เพิ่มสินค้า" }

export default function NewProductPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">เพิ่มสินค้า</h1>
      <p className="text-sm text-muted-foreground">
        ระบบสร้าง SKU ให้อัตโนมัติ และสินค้าใหม่มียอดคงเหลือ 0
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <NewProductForm />
      </Suspense>
    </>
  )
}

async function NewProductForm() {
  await connection()
  await requireSession()
  return <ProductForm action={createProduct} cancelHref="/products" />
}
