import type { Metadata } from "next"
import { LoginForm } from "./login-form"

export const metadata: Metadata = { title: "เข้าสู่ระบบ" }

export default function Page() {
  return <LoginForm />
}
