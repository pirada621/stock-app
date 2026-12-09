import "dotenv/config"
import assert from "node:assert/strict"
import { after, describe, mock, test } from "node:test"
import { prisma } from "@/lib/prisma"

// เขียนข้อมูลลงฐานข้อมูลใน DATABASE_URL แล้วลบเฉพาะของตัวเองตอนจบ ห้ามรันกับ production
let mailText = ""

mock.module("@/lib/mail", {
  namedExports: {
    isMailConfigured: () => true,
    sendMail: async ({ text }: { text: string }) => {
      mailText = text
    },
  },
})

describe("ตั้งรหัสผ่านใหม่", () => {
  const email = `reset-${crypto.randomUUID()}@example.com`

  after(async () => {
    await prisma.user.deleteMany({ where: { email } })
    await prisma.$disconnect()
  })

  test("session เดิมทุกตัวถูกยกเลิก", async () => {
    const { auth } = await import("@/lib/auth")
    const password = "old-password-123"
    await auth.api.signUpEmail({ body: { name: "ทดสอบ", email, password } })
    await auth.api.signInEmail({ body: { email, password } })
    await auth.api.signInEmail({ body: { email, password } })
    const sessions = () => prisma.session.count({ where: { user: { email } } })
    assert.equal(await sessions(), 2)

    await auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } })
    const token = /reset-password\/([^?\s]+)/.exec(mailText)?.[1]
    assert.ok(token)
    await auth.api.resetPassword({ body: { token, newPassword: "new-password-456" } })

    assert.equal(await sessions(), 0)
  })
})
