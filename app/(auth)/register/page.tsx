import type { Metadata } from "next"
import { RegisterForm } from "./register-form"

export const metadata: Metadata = { title: "สมัครสมาชิก" }

export default function Page() {
  return <RegisterForm />
}
