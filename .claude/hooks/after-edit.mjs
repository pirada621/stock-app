// PostToolUse hook: format และ lint ไฟล์ที่เพิ่งแก้ ห้าม semicolon และรันเทสต์เมื่อแก้โค้ดที่เทสต์ครอบคลุม
// exit 2 ทำให้ Claude เห็นข้อความใน stderr แล้วแก้ต่อ
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const input = JSON.parse(readFileSync(0, "utf8"))
const filePath = input.tool_input?.file_path
if (!filePath) process.exit(0)

const file = path.relative(root, path.resolve(root, filePath)).replaceAll("\\", "/")
const skip =
  file.startsWith("..") ||
  path.isAbsolute(file) ||
  /^(node_modules|\.next|src\/generated)\//.test(file) ||
  file === "next-env.d.ts" ||
  !/\.(ts|tsx|js|mjs)$/.test(file) ||
  !existsSync(path.join(root, file))
if (skip) process.exit(0)

function run(label, command, args, options) {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8", ...options })
  if (result.status === 0) return
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}${result.error?.message ?? ""}`
  console.error(`${label} ไม่ผ่านหลังแก้ ${file}\n${output.slice(-4000)}`)
  process.exit(2)
}

// จัด format ก่อน lint ใช้ค่าจาก .prettierrc และข้ามไฟล์ใน .prettierignore
run("Prettier", process.execPath, ["node_modules/prettier/bin/prettier.cjs", "--write", file])

run("ESLint", process.execPath, [
  "node_modules/eslint/bin/eslint.js",
  "--no-warn-ignored",
  "--rule",
  "semi: [error, never]",
  file,
])

if (/^(app|lib|tests|prisma)\//.test(file)) {
  // เทสต์เขียนข้อมูลลงฐานข้อมูล จึงรันเฉพาะกับฐานข้อมูลในเครื่อง
  const env = existsSync(path.join(root, ".env"))
    ? readFileSync(path.join(root, ".env"), "utf8")
    : ""
  const url = process.env.DATABASE_URL || env.match(/^DATABASE_URL=["']?([^"'\r\n]+)/m)?.[1]
  if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
    console.error("ข้ามเทสต์ เพราะ DATABASE_URL ไม่ใช่ฐานข้อมูลในเครื่อง")
    process.exit(2)
  }
  run("pnpm test", "pnpm test", [], { shell: true, timeout: 150000 })
}
