import { createTransport } from "nodemailer"

export function isMailConfigured() {
  return Boolean(process.env.SMTP_HOST)
}

export type Mail = { to?: string; bcc?: string[]; subject: string; text: string }

export async function sendMail(mail: Mail) {
  const host = process.env.SMTP_HOST
  if (!host) throw new Error("ยังไม่ได้ตั้งค่า SMTP_HOST")

  const port = Number(process.env.SMTP_PORT || 587)
  const user = process.env.SMTP_USER
  const local = host === "localhost" || host === "127.0.0.1"

  const transport = createTransport({
    host,
    port,
    secure: port === 465,
    // อีเมลมีลิงก์ตั้งรหัสผ่าน จึงห้ามส่งแบบไม่เข้ารหัสออกนอกเครื่อง
    requireTLS: port !== 465 && !local,
    auth: user ? { user, pass: process.env.SMTP_PASSWORD } : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 20_000,
  })
  await transport.sendMail({ from: process.env.SMTP_FROM || user, ...mail })
}
