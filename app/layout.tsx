import type { Metadata } from "next"
import { Noto_Sans_Thai } from "next/font/google"
import Link from "next/link"
import { UserMenu } from "@/components/user-menu"
import "./globals.css"

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-sans-thai",
  subsets: ["thai", "latin"],
})

export const metadata: Metadata = {
  title: { default: "StockApp", template: "%s | StockApp" },
  description: "ระบบคลังสินค้าเบิกจ่าย",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${notoSansThai.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b print:hidden">
          <nav className="mx-auto flex w-full max-w-4xl items-center gap-4 p-4">
            <Link href="/" className="font-semibold">
              StockApp
            </Link>
            <div className="flex flex-1 flex-wrap gap-x-4 gap-y-1">
              <Link href="/products">สินค้า</Link>
              <Link href="/stock/in">รับเข้า</Link>
              <Link href="/stock/out">เบิกจ่าย</Link>
              <Link href="/stock/return">รับคืน</Link>
              <Link href="/stock/adjust">ปรับยอด</Link>
              <Link href="/history">ประวัติ</Link>
              <Link href="/reports">รายงาน</Link>
              <Link href="/users">ผู้ใช้งาน</Link>
              <Link href="/settings">ตั้งค่า</Link>
            </div>
            <UserMenu />
          </nav>
        </header>
        <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4">{children}</main>
      </body>
    </html>
  )
}
