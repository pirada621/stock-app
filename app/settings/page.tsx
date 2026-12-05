import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { requireSession } from "@/lib/session"
import { SettingsForms } from "./settings-forms"

export const metadata: Metadata = { title: "ตั้งค่า" }

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">ตั้งค่า</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Settings({ searchParams }: Pick<PageProps<"/settings">, "searchParams">) {
  await connection()
  const { user } = await requireSession()
  const { saved } = await searchParams

  return (
    <>
      {saved === "profile" && <p role="status">บันทึกชื่อแล้ว</p>}
      {saved === "password" && <p role="status">เปลี่ยนรหัสผ่านแล้ว</p>}
      <SettingsForms name={user.name} email={user.email} />
    </>
  )
}
