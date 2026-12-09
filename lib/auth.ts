import { betterAuth } from "better-auth"
import { APIError } from "better-auth/api"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { isMailConfigured, sendMail } from "@/lib/mail"
import { prisma } from "@/lib/prisma"

function requireName(name: string) {
  if (!name.trim()) {
    throw new APIError("BAD_REQUEST", { code: "NAME_REQUIRED", message: "กรุณากรอกชื่อ" })
  }
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  databaseHooks: {
    user: {
      create: { before: async (user) => requireName(user.name) },
      update: {
        before: async (user) => {
          if (user.name !== undefined) requireName(user.name)
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    // สมัครแล้วให้เข้าสู่ระบบเองที่หน้า login
    autoSignIn: false,
    // ตั้งรหัสใหม่เพราะบัญชีอาจหลุด จึงต้องเตะ session เดิมออกทั้งหมด
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      if (isMailConfigured()) {
        // ไม่ await เพื่อไม่ให้เวลาตอบหรือ error บอกได้ว่าอีเมลนี้มีบัญชีหรือไม่
        void sendMail({
          to: user.email,
          subject: "ตั้งรหัสผ่านใหม่ StockApp",
          text: `เปิดลิงก์นี้เพื่อตั้งรหัสผ่านใหม่
${url}

ถ้าคุณไม่ได้ขอ ไม่ต้องทำอะไร`,
        }).catch((error) => console.error("ส่งอีเมลตั้งรหัสผ่านไม่สำเร็จ", error))
        return
      }
      // ลิงก์นี้ใช้ตั้งรหัสผ่านได้ จึงห้ามลง log นอกโหมดพัฒนา
      if (process.env.NODE_ENV !== "development") {
        throw new Error("ยังไม่ได้ตั้งค่าบริการส่งอีเมล")
      }
      console.log(`[auth] ลิงก์ตั้งรหัสผ่านใหม่ของ ${user.email}: ${url}`)
    },
  },
})
