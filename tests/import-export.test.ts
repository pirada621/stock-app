import "dotenv/config"
import assert from "node:assert/strict"
import { after, before, describe, mock, test } from "node:test"
import { prisma } from "@/lib/prisma"
import { createTestUser, deleteTestUser } from "./test-user"

// เขียนข้อมูลลงฐานข้อมูลใน DATABASE_URL แล้วลบเฉพาะของตัวเองตอนจบ ห้ามรันกับ production
const category = `ทดสอบนำเข้า-${crypto.randomUUID()}`
const barcode = `T${Date.now()}`
let userId = ""

mock.module("@/lib/session", {
  namedExports: { requireSession: async () => ({ user: { id: userId } }) },
})
mock.module("next/cache", { namedExports: { revalidatePath: () => {} } })

const header = "ชื่อสินค้า,หมวดหมู่,หน่วยนับ,จุดเตือนใกล้หมด,ราคาต่อหน่วย,บาร์โค้ด,ยอดตั้งต้น"

async function run(fields: { file?: string; csv?: string }) {
  const { importProducts } = await import("@/app/products/import/actions")
  const data = new FormData()
  if (fields.file !== undefined) data.set("file", new File([fields.file], "p.csv"))
  if (fields.csv !== undefined) data.set("csv", fields.csv)
  return importProducts({}, data)
}

const imported = () =>
  prisma.product.findMany({
    where: { category },
    include: { transactions: true },
    orderBy: { name: "asc" },
  })

const redirected = (error: unknown) =>
  String((error as { digest?: string }).digest).includes(";/products;")

before(async () => {
  userId = await createTestUser()
})

after(async () => {
  await prisma.stockTransaction.deleteMany({ where: { product: { category } } })
  await prisma.product.deleteMany({ where: { category } })
  await deleteTestUser(userId)
  await prisma.$disconnect()
})

describe("นำเข้าสินค้า", () => {
  const good = `${header}\nก,${category},ชิ้น,1,10,${barcode},7\nข,${category},ชิ้น,0,2,,`

  test("มีแถวผิดแถวเดียว ไม่บันทึกทั้งไฟล์ แม้ยืนยันตรง", async () => {
    const bad = `${good}\n,${category},ชิ้น,0,1,,`

    for (const input of [{ file: bad }, { csv: bad }]) {
      const state = await run(input)
      assert.deepEqual(
        state.errors?.map((e) => e.line),
        [4],
      )
    }
    assert.equal((await imported()).length, 0)
  })

  test("อัปโหลดครั้งแรกแสดง preview โดยยังไม่บันทึก", async () => {
    const state = await run({ file: good })

    assert.equal(state.preview?.rows.length, 2)
    assert.equal((await imported()).length, 0)
  })

  test("ยืนยันแล้วบันทึก ยอดตั้งต้นเป็นรายการรับเข้า", async () => {
    await assert.rejects(run({ csv: good }), redirected)

    const rows = await imported()
    assert.deepEqual(
      rows.map((p) => [p.name, p.quantity, p.barcode, p.transactions.map((t) => t.type)]),
      [
        ["ก", 7, barcode, ["IN"]],
        ["ข", 0, null, []],
      ],
    )
    assert.equal(rows[0].transactions[0].userId, userId)
    assert.match(rows[0].sku, /^SKU-\d+$/)
  })

  test("บาร์โค้ดที่มีในระบบแล้วถูกปฏิเสธ", async () => {
    const state = await run({ csv: `${header}\nค,${category},ชิ้น,0,1,${barcode},` })

    assert.equal(state.errors?.length, 1)
    assert.equal((await imported()).length, 2)
  })

  test("ไฟล์ที่ไม่ใช่ UTF-8 ถูกปฏิเสธ", async () => {
    const { importProducts } = await import("@/app/products/import/actions")
    const data = new FormData()
    // ข้อความไทยแบบ Windows-874
    data.set("file", new File([new Uint8Array([0xaa, 0xd7, 0xe8, 0xcd])], "p.csv"))

    const state = await importProducts({}, data)

    assert.match(state.message ?? "", /UTF-8/)
  })
})

describe("Export CSV", () => {
  test("ไม่มี session ได้ 401 ทั้งสองไฟล์", async () => {
    for (const name of ["products", "transactions"]) {
      const { GET } = await import(`@/app/api/export/${name}/route`)
      const response = await GET(new Request(`http://localhost/api/export/${name}`))
      assert.equal(response.status, 401)
    }
  })
})
