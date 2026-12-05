import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"

// ตรวจ session จริงกับฐานข้อมูล ใช้ก่อนอ่านข้อมูลทุกครั้ง
export async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() })
  // expired=1 บอก proxy ว่าอย่าส่งกลับ / แม้ยังมี cookie เก่าค้างอยู่
  if (!session) redirect("/login?expired=1")
  return session
}
