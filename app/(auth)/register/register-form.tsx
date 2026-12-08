"use client"

import Link from "next/link"
import { signUp } from "@/lib/auth-client"
import { AuthCard, ErrorMessage, Field, SubmitButton } from "../auth-ui"
import { useAuthSubmit } from "../use-auth-submit"

export function RegisterForm() {
  const { pending, error, onSubmit } = useAuthSubmit(
    ({ name, email, password }) => signUp.email({ name: name.trim(), email, password }),
    // ตั้งใจโหลดใหม่ทั้งหน้า
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    () => window.location.assign("/login?registered=1"),
  )

  return (
    <AuthCard title="สมัครสมาชิก">
      <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4">
        <ErrorMessage message={error} />
        <Field label="ชื่อ" name="name" autoComplete="name" />
        <Field label="อีเมล" name="email" type="email" autoComplete="email" />
        <Field
          label="รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)"
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
        />
        <SubmitButton pending={pending} label="สมัครสมาชิก" pendingLabel="กำลังสมัคร..." />
      </form>
      <Link href="/login" className="text-sm underline">
        มีบัญชีแล้ว เข้าสู่ระบบ
      </Link>
    </AuthCard>
  )
}
