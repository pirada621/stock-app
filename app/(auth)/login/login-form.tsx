"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { signIn } from "@/lib/auth-client"
import { AuthCard, ErrorMessage, Field, SubmitButton } from "../auth-ui"
import { useAuthSubmit } from "../use-auth-submit"

function Notice() {
  const params = useSearchParams()
  const message = params.has("registered")
    ? "ส่งข้อมูลสมัครแล้ว กรุณาเข้าสู่ระบบ หากอีเมลนี้เคยสมัครไว้ ให้ใช้รหัสผ่านเดิม"
    : params.has("reset")
      ? "ตั้งรหัสผ่านใหม่แล้ว กรุณาเข้าสู่ระบบ"
      : params.has("expired")
        ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่"
        : ""
  if (!message) return null
  return (
    <p role="status" className="text-sm">
      {message}
    </p>
  )
}

export function LoginForm() {
  const { pending, error, onSubmit } = useAuthSubmit(
    ({ email, password }) => signIn.email({ email, password }),
    // โหลดหน้าใหม่ทั้งหน้า ให้ proxy เห็น cookie และไม่ใช้ cache ของ router
    // ตั้งใจโหลดใหม่ทั้งหน้า
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    () => window.location.assign("/"),
  )

  return (
    <AuthCard title="เข้าสู่ระบบ">
      <Suspense>
        <Notice />
      </Suspense>
      <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4">
        <ErrorMessage message={error} />
        <Field label="อีเมล" name="email" type="email" autoComplete="email" />
        <Field label="รหัสผ่าน" name="password" type="password" autoComplete="current-password" />
        <SubmitButton pending={pending} label="เข้าสู่ระบบ" pendingLabel="กำลังเข้าสู่ระบบ..." />
      </form>
      <div className="flex justify-between text-sm underline">
        <Link href="/register">สมัครสมาชิก</Link>
        <Link href="/forgot-password">ลืมรหัสผ่าน</Link>
      </div>
    </AuthCard>
  )
}
