import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"
import { ImportForm } from "@/app/products/import/import-form"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = { title: "นำเข้าสินค้า" }

export default function ImportPage() {
  return (
    <>
      <Link href="/products" className="text-sm underline">
        ← กลับไปรายการสินค้า
      </Link>
      <h1 className="text-2xl font-semibold">นำเข้าสินค้าจาก CSV</h1>
      <p className="text-sm text-muted-foreground">
        สร้างสินค้าใหม่ทุกแถว ระบบสร้าง SKU ให้ และบันทึกยอดตั้งต้นเป็นรายการรับเข้า
      </p>
      <a href="/import-template.csv" download className="text-sm underline">
        ดาวน์โหลดไฟล์ตัวอย่าง
      </a>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <Import />
      </Suspense>
    </>
  )
}

async function Import() {
  await connection()
  await requireSession()
  return <ImportForm />
}
