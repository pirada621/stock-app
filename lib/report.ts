import { prisma } from "@/lib/prisma"

export async function getMovementReport(days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  const [products, totals] = await Promise.all([
    prisma.product.findMany({
      select: { id: true, sku: true, name: true, unit: true, quantity: true },
      orderBy: { sku: "asc" },
    }),
    prisma.stockTransaction.groupBy({
      by: ["productId", "type"],
      where: { createdAt: { gte: since } },
      _sum: { quantity: true },
    }),
  ])

  const sum = new Map(totals.map((row) => [row.productId + row.type, row._sum.quantity ?? 0]))

  return products.map((product) => ({
    ...product,
    received: sum.get(product.id + "IN") ?? 0,
    issued: sum.get(product.id + "OUT") ?? 0,
    returned: sum.get(product.id + "RETURN") ?? 0,
    adjusted: (sum.get(product.id + "ADJUST_IN") ?? 0) - (sum.get(product.id + "ADJUST_OUT") ?? 0),
  }))
}
