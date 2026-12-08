"use client"

import { useActionState, useLayoutEffect, useState } from "react"
import type { StockFormState } from "@/app/stock/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Props = {
  action: (state: StockFormState, formData: FormData) => Promise<StockFormState>
  products: { id: string; label: string }[]
  defaultProductId: string
  submitLabel: string
}

export function StockForm({ action, products, defaultProductId, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {})
  // cacheComponents ซ่อนหน้าเดิมไว้แทนการ unmount จึงต้องเก็บกวาดข้อความ error ตอนออกจากหน้า
  // ไม่อย่างนั้นกลับมาแล้วยังเห็นข้อความเก่า ค่าที่กรอกไว้ยังอยู่
  const [dismissed, setDismissed] = useState<StockFormState>()
  useLayoutEffect(() => () => setDismissed(state), [state])
  const { values } = state
  const { errors, message }: StockFormState = state === dismissed ? {} : state

  const errorProps = (field: "productId" | "quantity" | "note") => ({
    id: field,
    name: field,
    "aria-invalid": errors?.[field] ? true : undefined,
    "aria-describedby": errors?.[field] ? `${field}-error` : undefined,
  })

  const errorText = (field: "productId" | "quantity" | "note") =>
    errors?.[field] && (
      <p id={`${field}-error`} className="text-sm text-destructive">
        {errors[field]}
      </p>
    )

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="productId">สินค้า</Label>
        <select
          // select ไม่รับ defaultValue ใหม่หลังฟอร์มถูกล้าง จึงต้องสร้างใหม่ด้วย key
          // key ต้องอยู่ก่อน spread ไม่อย่างนั้น React จะเตือนว่า option ไม่มี key
          key={values?.productId ?? defaultProductId}
          {...errorProps("productId")}
          defaultValue={values?.productId ?? defaultProductId}
          className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
        >
          <option value="">เลือกสินค้า</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.label}
            </option>
          ))}
        </select>
        {errorText("productId")}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="quantity">จำนวน</Label>
        <Input {...errorProps("quantity")} inputMode="numeric" defaultValue={values?.quantity} />
        {errorText("quantity")}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="note">หมายเหตุ (ไม่บังคับ)</Label>
        <Input {...errorProps("note")} defaultValue={values?.note} />
        {errorText("note")}
      </div>

      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {pending ? "กำลังบันทึก..." : submitLabel}
      </Button>
    </form>
  )
}
