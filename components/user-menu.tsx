"use client"

import { LogOutIcon, SettingsIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { signOut, useSession } from "@/lib/auth-client"

// ข้ามสระนำหน้า เช่น "เอก" ใช้ "อ"
const initial = (name: string) => (name.match(/[^\sเแโใไ]/u)?.[0] ?? "?").toUpperCase()

export function UserMenu() {
  const { data: session } = useSession()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  if (!session) return null
  const { name, email } = session.user

  async function logout() {
    setPending(true)
    setFailed(false)
    try {
      const { error } = await signOut()
      if (!error) {
        // ตั้งใจโหลดใหม่ทั้งหน้า ล้างข้อมูลของผู้ใช้เดิมที่ค้างใน router
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login")
        return
      }
    } catch {}
    setPending(false)
    setFailed(true)
  }

  return (
    <div className="ml-auto flex min-w-0 items-center gap-2">
      {failed && (
        <span role="alert" className="text-sm text-destructive">
          ออกจากระบบไม่สำเร็จ
        </span>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" aria-label={`เมนูผู้ใช้ ${name}`} />}>
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground"
          >
            {initial(name)}
          </span>
          <span className="hidden max-w-32 truncate sm:inline">{name}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="wrap-break-word">
              {name}
              <br />
              {email}
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link href="/settings" />}>
            <SettingsIcon />
            ตั้งค่า
          </DropdownMenuItem>
          <DropdownMenuItem onClick={logout} disabled={pending}>
            <LogOutIcon />
            {pending ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
