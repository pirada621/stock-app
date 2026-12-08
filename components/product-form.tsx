"use client"

import Link from "next/link"
import { useActionState } from "react"
import type { ProductFormState } from "@/app/products/actions"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { ProductField, ProductFormValues } from "@/lib/product-validation"

const fields: { name: ProductField; label: string; inputMode?: "numeric" | "decimal" }[] = [
  { name: "name", label: "ชื่อสินค้า" },
  { name: "category", label: "หมวดหมู่" },
  { name: "unit", label: "หน่วยนับ" },
  { name: "reorderPoint", label: "จุดเตือนใกล้หมด", inputMode: "numeric" },
  { name: "price", label: "ราคาต่อหน่วย (บาท)", inputMode: "decimal" },
  { name: "barcode", label: "บาร์โค้ด (ไม่บังคับ)" },
]

type Props = {
  action: (state: ProductFormState, formData: FormData) => Promise<ProductFormState>
  initialValues?: ProductFormValues
  cancelHref: string
}

export function ProductForm({ action, initialValues, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, {})
  // React ล้างฟอร์มหลัง action จึงต้องส่งค่าที่ผู้ใช้กรอกกลับมาเป็น defaultValue
  const values = state.values ?? initialValues

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}

      {fields.map(({ name, label, inputMode }) => {
        const error = state.errors?.[name]
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <Label htmlFor={name}>{label}</Label>
            <Input
              id={name}
              name={name}
              inputMode={inputMode}
              defaultValue={values?.[name]}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${name}-error` : undefined}
            />
            {error && (
              <p id={`${name}-error`} className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        )
      })}

      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "กำลังบันทึก..." : "บันทึก"}
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
          ยกเลิก
        </Link>
      </div>
    </form>
  )
}
