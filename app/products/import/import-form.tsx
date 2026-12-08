"use client"

import { useActionState } from "react"
import { importProducts } from "@/app/products/import/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function ImportForm() {
  const [state, action, pending] = useActionState(importProducts, {})
  const { message, errors, preview } = state

  return (
    <>
      <form action={action} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="file">ไฟล์ CSV (UTF-8)</Label>
          <Input id="file" type="file" name="file" accept=".csv,text/csv" required />
        </div>
        <Button type="submit" variant="outline" disabled={pending} className="self-start">
          {pending ? "กำลังตรวจ..." : "ตรวจไฟล์"}
        </Button>
      </form>

      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}

      {errors && (
        <div role="alert" className="flex flex-col gap-1 text-sm text-destructive">
          <p className="font-medium">ยังไม่ได้บันทึกอะไร กรุณาแก้ไฟล์แล้วตรวจใหม่</p>
          <ul>
            {errors.map((error, index) => (
              <li key={index}>
                แถว {error.line}: {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {preview && (
        <form action={action} className="flex flex-col gap-3">
          <p>ตรวจผ่าน {preview.rows.length.toLocaleString("th-TH")} รายการ ยังไม่ได้บันทึก</p>
          <ul className="divide-y rounded-lg border">
            {preview.rows.map(({ line, data, quantity }) => (
              <li key={line} className="flex justify-between gap-3 p-3">
                <div>
                  <p className="font-medium">{data.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {data.category} · จุดเตือน {data.reorderPoint} · {data.price} บาท
                    {data.barcode && ` · ${data.barcode}`}
                  </p>
                </div>
                <p className="shrink-0">
                  {quantity.toLocaleString("th-TH")} {data.unit}
                </p>
              </li>
            ))}
          </ul>
          <input type="hidden" name="csv" value={preview.csv} />
          <Button type="submit" size="lg" disabled={pending} className="self-start">
            {pending ? "กำลังนำเข้า..." : "ยืนยันนำเข้า"}
          </Button>
        </form>
      )}
    </>
  )
}
