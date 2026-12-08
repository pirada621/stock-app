import "dotenv/config"
import assert from "node:assert/strict"
import { after, before, describe, mock, test } from "node:test"
import { prisma } from "@/lib/prisma"

// เขียนข้อมูลลงฐานข้อมูลใน DATABASE_URL แล้วลบเฉพาะของตัวเองตอนจบ ห้ามรันกับ production
let cookie = ""

// server action อ่าน cookie ผ่าน next/headers ซึ่งใช้นอก request ของ Next ไม่ได้ จึงจำลองแทน
mock.module("next/headers", {
  namedExports: { headers: async () => new Headers(cookie ? { cookie } : {}) },
})

const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [name, value] of Object.entries(values)) data.set(name, value)
  return data
}

const toLogin = (error: unknown) =>
  String((error as { digest?: string }).digest).includes("/login?expired=1")

describe("คำขอที่ไม่มี session", () => {
  const name = `ทดสอบ-auth-${crypto.randomUUID()}`
  let productId = ""

  before(async () => {
    const product = await prisma.product.create({
      data: {
        sku: `TEST-${crypto.randomUUID()}`,
        name,
        category: "ทดสอบ",
        unit: "ชิ้น",
        price: 1,
        quantity: 5,
      },
    })
    productId = product.id
  })

  after(async () => {
    await prisma.stockTransaction.deleteMany({ where: { productId } })
    await prisma.product.deleteMany({ where: { name: { startsWith: name } } })
    await prisma.$disconnect()
  })

  for (const [label, value] of [
    ["ไม่มี cookie", ""],
    ["cookie ปลอม", "better-auth.session_token=fake"],
  ]) {
    test(`server action ทุกตัวถูกปฏิเสธ และข้อมูลไม่เปลี่ยน (${label})`, async () => {
      cookie = value
      const products = await import("@/app/products/actions")
      const stock = await import("@/app/stock/actions")
      const input = {
        name: `${name}-ใหม่`,
        category: "ทดสอบ",
        unit: "ชิ้น",
        reorderPoint: "0",
        price: "1",
      }
      const movement = form({ productId, quantity: "1", note: "" })

      await assert.rejects(products.createProduct({}, form(input)), toLogin)
      await assert.rejects(products.updateProduct(productId, {}, form(input)), toLogin)
      await assert.rejects(products.deleteProduct(productId), toLogin)
      await assert.rejects(stock.stockInAction({}, movement), toLogin)
      await assert.rejects(stock.stockOutAction({}, movement), toLogin)
      await assert.rejects(stock.adjustStockAction({}, movement), toLogin)
      await assert.rejects(stock.returnStockAction({}, movement), toLogin)
      const { importProducts } = await import("@/app/products/import/actions")
      await assert.rejects(importProducts({}, form({ csv: "x" })), toLogin)

      const rows = await prisma.product.findMany({
        where: { name: { startsWith: name } },
        include: { transactions: true },
      })
      assert.equal(rows.length, 1)
      assert.equal(rows[0].name, name)
      assert.equal(rows[0].quantity, 5)
      assert.equal(rows[0].transactions.length, 0)
    })
  }
})
