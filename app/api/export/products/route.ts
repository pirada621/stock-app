import { auth } from "@/lib/auth"
import { csvResponse } from "@/lib/csv"
import { prisma } from "@/lib/prisma"

// proxy ไม่ครอบ /api จึงต้องตรวจ session ที่นี่
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return new Response("กรุณาเข้าสู่ระบบ", { status: 401 })

  const products = await prisma.product.findMany({ orderBy: { sku: "asc" } })

  return csvResponse("stock-balance.csv", [
    ["SKU", "ชื่อสินค้า", "หมวดหมู่", "หน่วยนับ", "ยอดคงเหลือ", "จุดเตือนใกล้หมด", "ราคาต่อหน่วย", "บาร์โค้ด"],
    ...products.map((p) => [
      p.sku,
      p.name,
      p.category,
      p.unit,
      p.quantity,
      p.reorderPoint,
      p.price.toNumber(),
      p.barcode,
    ]),
  ])
}
