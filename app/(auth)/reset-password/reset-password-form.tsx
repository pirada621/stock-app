"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { authClient } from "@/lib/auth-client"
import { AuthCard, ErrorMessage, Field, SubmitButton } from "../auth-ui"
import { useAuthSubmit } from "../use-auth-submit"

export function ResetPasswordForm() {
  const token = useSearchParams().get("token")
  const { pending, error, onSubmit } = useAuthSubmit(
    ({ newPassword }) => authClient.resetPassword({ newPassword, token: token ?? "" }),
    // ตั้งใจโหลดใหม่ทั้งหน้า
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    () => window.location.assign("/login?reset=1"),
  )

  return (
    <AuthCard title="ตั้งรหัสผ่านใหม่">
      {token ? (
        <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4">
          <ErrorMessage message={error} />
          <Field
            label="รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)"
            name="newPassword"
            type="password"
            minLength={8}
            autoComplete="new-password"
          />
          <SubmitButton pending={pending} label="บันทึกรหัสผ่านใหม่" pendingLabel="กำลังบันทึก..." />
        </form>
      ) : (
        <ErrorMessage message="ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่" />
      )}
      <Link href="/forgot-password" className="text-sm underline">
        ขอลิงก์ใหม่
      </Link>
    </AuthCard>
  )
}
