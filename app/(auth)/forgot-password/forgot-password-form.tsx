"use client"

import Link from "next/link"
import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import { AuthCard, ErrorMessage, Field, SubmitButton } from "../auth-ui"
import { useAuthSubmit } from "../use-auth-submit"

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false)
  const { pending, error, onSubmit } = useAuthSubmit(
    ({ email }) => authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }),
    () => setSent(true),
  )

  return (
    <AuthCard title="ลืมรหัสผ่าน">
      {sent ? (
        <p role="status" className="text-sm">
          หากอีเมลนี้มีบัญชีอยู่ ระบบได้สร้างลิงก์ตั้งรหัสผ่านใหม่ให้แล้ว
        </p>
      ) : (
        <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4">
          <ErrorMessage message={error} />
          <Field label="อีเมล" name="email" type="email" autoComplete="email" />
          <SubmitButton pending={pending} label="ขอลิงก์ตั้งรหัสผ่านใหม่" pendingLabel="กำลังส่งคำขอ..." />
        </form>
      )}
      <Link href="/login" className="text-sm underline">
        กลับไปเข้าสู่ระบบ
      </Link>
    </AuthCard>
  )
}
