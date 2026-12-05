import type { Metadata } from "next"
import { Suspense } from "react"
import { ResetPasswordForm } from "./reset-password-form"

export const metadata: Metadata = { title: "ตั้งรหัสผ่านใหม่" }

export default function Page() {
  return (
    <Suspense fallback={<p>กำลังโหลด...</p>}>
      <ResetPasswordForm />
    </Suspense>
  )
}
