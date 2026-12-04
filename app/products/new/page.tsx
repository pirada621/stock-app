import type { Metadata } from "next"
import { createProduct } from "@/app/products/actions"
import { ProductForm } from "@/components/product-form"

export const metadata: Metadata = { title: "เพิ่มสินค้า" }

export default function NewProductPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">เพิ่มสินค้า</h1>
      <p className="text-sm text-muted-foreground">
        ระบบสร้าง SKU ให้อัตโนมัติ และสินค้าใหม่มียอดคงเหลือ 0
      </p>
      <ProductForm action={createProduct} cancelHref="/products" />
    </>
  )
}
