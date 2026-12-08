import { isMailConfigured, sendMail } from "@/lib/mail"
import { prisma } from "@/lib/prisma"

// lowStockNotifiedAt กันส่งซ้ำ: ตั้งค่าตอนส่ง และล้างเมื่อยอดกลับขึ้นเหนือจุดเตือน
// ฟังก์ชันนี้ไม่โยน error เพราะอีเมลต้องไม่ทำให้รายการสต็อกล้ม
// decreased เป็น true เฉพาะรายการที่ลดยอด การรับเข้าไม่ถือว่ายอดข้ามจุดเตือน
export async function syncLowStockAlert(productId: string, decreased: boolean) {
  try {
    await prisma.product.updateMany({
      where: {
        id: productId,
        lowStockNotifiedAt: { not: null },
        quantity: { gt: prisma.product.fields.reorderPoint },
      },
      data: { lowStockNotifiedAt: null },
    })
    if (!decreased || !isMailConfigured()) return

    // จองก่อนส่งในคำสั่งเดียว สองคำขอพร้อมกันจะส่งแค่ครั้งเดียว
    const claimedAt = new Date()
    const { count } = await prisma.product.updateMany({
      where: {
        id: productId,
        lowStockNotifiedAt: null,
        quantity: { lte: prisma.product.fields.reorderPoint },
      },
      data: { lowStockNotifiedAt: claimedAt },
    })
    if (count === 0) return

    try {
      await sendAlert(productId)
    } catch (error) {
      // ส่งไม่สำเร็จ ปล่อยการจองเพื่อให้ลองใหม่ตอนเบิกครั้งถัดไป
      await prisma.product.updateMany({
        where: { id: productId, lowStockNotifiedAt: claimedAt },
        data: { lowStockNotifiedAt: null },
      })
      throw error
    }
  } catch (error) {
    console.error("ส่งอีเมลแจ้งเตือนสินค้าใกล้หมดไม่สำเร็จ", error)
  }
}

async function sendAlert(productId: string) {
  const [product, users] = await Promise.all([
    prisma.product.findUniqueOrThrow({ where: { id: productId } }),
    prisma.user.findMany({ select: { email: true } }),
  ])
  if (users.length === 0) return

  const quantity = `${product.quantity.toLocaleString("th-TH")} ${product.unit}`
  await sendMail({
    // ใช้ bcc ไม่ให้ผู้รับเห็นอีเมลของกันและกัน
    bcc: users.map((user) => user.email),
    subject: `สินค้าใกล้หมด: ${product.name} เหลือ ${quantity}`,
    text: [
      `${product.sku} ${product.name}`,
      `ยอดคงเหลือ ${quantity}`,
      `จุดเตือนใกล้หมด ${product.reorderPoint.toLocaleString("th-TH")} ${product.unit}`,
      `${process.env.BETTER_AUTH_URL ?? ""}/products/${product.id}`,
    ].join("\n"),
  })
}
