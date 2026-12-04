import Link from "next/link"

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">ไม่พบหน้าที่ต้องการ</h1>
      <Link href="/products" className="underline">
        กลับไปรายการสินค้า
      </Link>
    </>
  )
}
