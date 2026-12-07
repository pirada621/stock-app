// ใช้โดย service migrate ใน docker-compose.yml
// seed.ts ลบสินค้าและประวัติทั้งหมด จึงให้รันเฉพาะตอนที่ยังไม่มีสินค้าเลย
import { execSync } from "node:child_process"
import pg from "pg"

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
const { rowCount } = await client.query('SELECT 1 FROM "Product" LIMIT 1')
await client.end()

if (rowCount === 0) {
  execSync("prisma db seed --config prisma7.config.ts", { stdio: "inherit" })
} else {
  console.log("มีสินค้าอยู่แล้ว ข้าม seed เพื่อไม่ให้ข้อมูลถูกลบ")
}
