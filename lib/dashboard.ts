import { prisma } from "@/lib/prisma"

export async function getDashboard() {
  const [productCount, lowStock, recent] = await Promise.all([
    prisma.product.count(),
    prisma.product.findMany({
      // ใกล้หมดคือ quantity <= reorderPoint
      where: { quantity: { lte: prisma.product.fields.reorderPoint } },
      select: { id: true, sku: true, name: true, unit: true, quantity: true, reorderPoint: true },
      orderBy: [{ quantity: "asc" }, { sku: "asc" }],
    }),
    prisma.stockTransaction.findMany({
      include: { product: { select: { name: true, unit: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ])

  return { productCount, lowStock, recent }
}
