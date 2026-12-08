import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { prisma } from "@/lib/prisma"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = { title: "ผู้ใช้งาน" }

export default function UsersPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">ผู้ใช้งาน</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <UserList />
      </Suspense>
    </>
  )
}

async function UserList() {
  await connection()
  const session = await requireSession()
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  })

  const dateFormat = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeZone: "Asia/Bangkok",
  })

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ชื่อ / อีเมล</TableHead>
          <TableHead className="text-right">สมัครเมื่อ</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => (
          <TableRow key={user.id}>
            <TableCell className="break-all whitespace-normal">
              <span className="font-medium">{user.name}</span>
              {user.id === session.user.id && <span className="text-muted-foreground"> (คุณ)</span>}
              <span className="block text-xs text-muted-foreground">{user.email}</span>
            </TableCell>
            <TableCell className="text-right">{dateFormat.format(user.createdAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
