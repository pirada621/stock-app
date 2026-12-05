import { prisma } from "@/lib/prisma"

// StockTransaction.userId เป็น foreign key เทสต์ที่บันทึกรายการจึงต้องมีผู้ใช้จริง
export async function createTestUser() {
  const id = `test-user-${crypto.randomUUID()}`
  await prisma.user.create({ data: { id, name: "ผู้ใช้ทดสอบ", email: `${id}@example.test` } })
  return id
}

// ลบรายการของผู้ใช้ก่อนด้วยการลบสินค้าทดสอบ แล้วจึงเรียกฟังก์ชันนี้
export async function deleteTestUser(id: string) {
  await prisma.user.delete({ where: { id } })
}
