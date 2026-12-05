import { useState } from "react"

type AuthError = { code?: string; status: number }

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  INVALID_EMAIL: "รูปแบบอีเมลไม่ถูกต้อง",
  PASSWORD_TOO_SHORT: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร",
  PASSWORD_TOO_LONG: "รหัสผ่านยาวเกินไป",
  INVALID_TOKEN: "ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่",
  INVALID_PASSWORD: "รหัสผ่านปัจจุบันไม่ถูกต้อง",
  NAME_REQUIRED: "กรุณากรอกชื่อ",
}

export function useAuthSubmit(
  action: (values: Record<string, string>) => Promise<{ error: AuthError | null }>,
  onSuccess: () => void,
) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setPending(true)
    setError("")
    try {
      const result = await action(values)
      if (!result.error) {
        onSuccess()
        return
      }
      const { code, status } = result.error
      setError(
        status === 429
          ? "ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่"
          : (messages[code ?? ""] ?? "ทำรายการไม่สำเร็จ กรุณาลองใหม่"),
      )
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่")
    }
    setPending(false)
  }

  return { pending, error, onSubmit }
}
