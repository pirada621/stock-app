"use client"

import { AuthCard, ErrorMessage, Field, SubmitButton } from "@/app/(auth)/auth-ui"
import { useAuthSubmit } from "@/app/(auth)/use-auth-submit"
import { authClient } from "@/lib/auth-client"

// โหลดหน้าใหม่ทั้งหน้า ให้ชื่อบนแถบเมนูเปลี่ยนตามและฟอร์มว่าง
const reload = (saved: string) => () =>
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/settings?saved=${saved}`)

export function SettingsForms({ name, email }: { name: string; email: string }) {
  const profile = useAuthSubmit(
    (values) => authClient.updateUser({ name: values.name.trim() }),
    reload("profile"),
  )
  const password = useAuthSubmit(
    ({ currentPassword, newPassword }) =>
      authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }),
    reload("password"),
  )

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <AuthCard as="h2" title="ข้อมูลของฉัน">
        <p className="text-muted-foreground">{email}</p>
        <form method="post" onSubmit={profile.onSubmit} className="flex flex-col gap-4">
          <ErrorMessage message={profile.error} />
          <Field label="ชื่อ" name="name" defaultValue={name} autoComplete="name" />
          <SubmitButton pending={profile.pending} label="บันทึกชื่อ" pendingLabel="กำลังบันทึก..." />
        </form>
      </AuthCard>
      <AuthCard as="h2" title="เปลี่ยนรหัสผ่าน">
        <form method="post" onSubmit={password.onSubmit} className="flex flex-col gap-4">
          <ErrorMessage message={password.error} />
          <Field
            label="รหัสผ่านปัจจุบัน"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
          />
          <Field
            label="รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)"
            name="newPassword"
            type="password"
            minLength={8}
            autoComplete="new-password"
          />
          <SubmitButton pending={password.pending} label="เปลี่ยนรหัสผ่าน" pendingLabel="กำลังบันทึก..." />
        </form>
      </AuthCard>
    </div>
  )
}
