import { connection } from "next/server"
import { prisma } from "@/lib/prisma"

// ฐานข้อมูลที่ค้างโดยไม่ตอบต้องนับว่าล่ม ไม่ใช่ปล่อยให้ request รอไปเรื่อย ๆ
const TIMEOUT_MS = 3000

export async function GET() {
  // ต้องตรวจทุกครั้งที่ถูกเรียก ห้าม prerender ตอน build
  await connection()

  let timer: NodeJS.Timeout | undefined
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("ฐานข้อมูลไม่ตอบสนอง")), TIMEOUT_MS)
      }),
    ])
    return respond("ok", 200)
  } catch (error) {
    // รายละเอียด error ลง log เท่านั้น ไม่ส่งออกไปเพราะ endpoint นี้ไม่ต้อง login
    console.error("[health]", error)
    return respond("error", 503)
  } finally {
    clearTimeout(timer)
  }
}

function respond(status: "ok" | "error", code: number) {
  return Response.json({ status }, { status: code, headers: { "Cache-Control": "no-store" } })
}
