import type { Metadata } from "next"
import { Noto_Sans_Thai } from "next/font/google"
import Link from "next/link"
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
        <header className="border-b">
          <nav className="mx-auto flex w-full max-w-4xl gap-4 p-4">
            <Link href="/" className="font-semibold">
              StockApp
            </Link>
            <Link href="/products">สินค้า</Link>
            <Link href="/stock/in">รับเข้า</Link>
            <Link href="/stock/out">เบิกจ่าย</Link>
          </nav>
        </header>
        <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4">{children}</main>
      </body>
    </html>
  )
}
