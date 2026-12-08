import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // HSTS ตั้งที่ reverse proxy ตอนมี HTTPS แล้ว
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        // URL หน้าตั้งรหัสผ่านใหม่มี token จึงห้ามส่ง path ออกไปเว็บอื่น
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // กล้องใช้สแกนบาร์โค้ดในแอปนี้เท่านั้น
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
