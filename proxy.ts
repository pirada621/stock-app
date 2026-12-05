import { getSessionCookie } from "better-auth/cookies"
import { NextResponse, type NextRequest } from "next/server"

const publicPaths = ["/login", "/register", "/forgot-password", "/reset-password"]

// ตรวจแค่ว่ามี cookie ไม่ได้ยืนยันว่า session ยังใช้ได้
// หน้าและ server action ต้องตรวจ session จริงเองอีกชั้น
export function proxy(request: NextRequest) {
  const hasSession = Boolean(getSessionCookie(request))
  const isPublic = publicPaths.includes(request.nextUrl.pathname)

  if (!hasSession && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  if (hasSession && isPublic && !request.nextUrl.searchParams.has("expired")) {
    return NextResponse.redirect(new URL("/", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon\\.ico|.*\\..*).*)"],
}
