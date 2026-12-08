"use client"

import { useActionState, useLayoutEffect, useRef, useState } from "react"
import type { StockFormState } from "@/app/stock/actions"
import { ProductScanner } from "@/components/product-scanner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { ScanTarget } from "@/lib/scan"
import type { StockFormValues } from "@/lib/stock-validation"

type Field = keyof StockFormValues

type Props = {
  action: (state: StockFormState, formData: FormData) => Promise<StockFormState>
  // ช่องเลือกหลัก: สินค้า หรือรายการเบิกที่จะรับคืน
  target: { name: "productId" | "transactionId"; label: string; placeholder: string }
  options: { id: string; label: string }[]
  defaultTarget: string
  // มีเมื่อช่องเลือกเป็นสินค้า ใช้สแกนเพื่อเลือก
  scanTargets?: ScanTarget[]
  withDirection?: boolean
  noteLabel?: string
  submitLabel: string
}

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"

export function StockForm({
  action,
  target,
  options,
  defaultTarget,
  scanTargets,
  withDirection,
  noteLabel = "หมายเหตุ (ไม่บังคับ)",
  submitLabel,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {})
  // cacheComponents ซ่อนหน้าเดิมไว้แทนการ unmount จึงต้องเก็บกวาดข้อความ error ตอนออกจากหน้า
  // ไม่อย่างนั้นกลับมาแล้วยังเห็นข้อความเก่า ค่าที่กรอกไว้ยังอยู่
  const [dismissed, setDismissed] = useState<StockFormState>()
  useLayoutEffect(() => () => setDismissed(state), [state])
  const { values } = state
  const { errors, message }: StockFormState = state === dismissed ? {} : state

  const errorProps = (field: Field) => ({
    id: field,
    name: field,
    "aria-invalid": errors?.[field] ? true : undefined,
    "aria-describedby": errors?.[field] ? `${field}-error` : undefined,
  })

  const errorText = (field: Field) =>
    errors?.[field] && (
      <p id={`${field}-error`} className="text-sm text-destructive">
        {errors[field]}
      </p>
    )

  const selected = values?.[target.name] ?? defaultTarget
  const targetRef = useRef<HTMLSelectElement>(null)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}

      {scanTargets && (
        <ProductScanner
          products={scanTargets}
          onFound={(id) => {
            if (targetRef.current) targetRef.current.value = id
          }}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={target.name}>{target.label}</Label>
        <select
          // select ไม่รับ defaultValue ใหม่หลังฟอร์มถูกล้าง จึงต้องสร้างใหม่ด้วย key
          // key ต้องอยู่ก่อน spread ไม่อย่างนั้น React จะเตือนว่า option ไม่มี key
          key={selected}
          ref={targetRef}
          {...errorProps(target.name)}
          defaultValue={selected}
          className={selectClass}
        >
          <option value="">{target.placeholder}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        {errorText(target.name)}
      </div>

      {withDirection && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="direction">ปรับยอด</Label>
          <select
            key={values?.direction ?? ""}
            {...errorProps("direction")}
            defaultValue={values?.direction ?? ""}
            className={selectClass}
          >
            <option value="">เลือกเพิ่มหรือลด</option>
            <option value="in">เพิ่มยอด (+)</option>
            <option value="out">ลดยอด (−)</option>
          </select>
          {errorText("direction")}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="quantity">จำนวน</Label>
        <Input {...errorProps("quantity")} inputMode="numeric" defaultValue={values?.quantity} />
        {errorText("quantity")}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="note">{noteLabel}</Label>
        <Input {...errorProps("note")} defaultValue={values?.note} />
        {errorText("note")}
      </div>

      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {pending ? "กำลังบันทึก..." : submitLabel}
      </Button>
    </form>
  )
}
