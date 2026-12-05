import { betterAuth } from "better-auth"
import { APIError } from "better-auth/api"
import { prismaAdapter } from "better-auth/adapters/prisma"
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
    sendResetPassword: async ({ user, url }) => {
      // ลิงก์นี้ใช้ตั้งรหัสผ่านได้ จึงห้ามลง log นอกโหมดพัฒนา
      if (process.env.NODE_ENV !== "development") {
        throw new Error("ยังไม่ได้ตั้งค่าบริการส่งอีเมล")
      }
      console.log(`[auth] ลิงก์ตั้งรหัสผ่านใหม่ของ ${user.email}: ${url}`)
    },
  },
})
