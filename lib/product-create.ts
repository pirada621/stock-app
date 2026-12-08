import type { Prisma } from "@/src/generated/prisma/client"

export async function nextSku(client: Prisma.TransactionClient) {
  const [{ number }] = await client.$queryRaw<{ number: bigint }[]>`
    SELECT nextval('product_sku_seq') AS number
  `
  return `SKU-${number}`
}
