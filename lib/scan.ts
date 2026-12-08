export type ScanTarget = { id: string; sku: string; barcode: string | null }

// รหัสจากกล้องหรือเครื่องสแกนอาจเป็นบาร์โค้ดของสินค้า หรือ QR ของ SKU
export function findByCode<T extends ScanTarget>(products: T[], code: string) {
  const value = code.trim()
  if (!value) return
  return (
    products.find((product) => product.barcode === value) ??
    products.find((product) => product.sku.toUpperCase() === value.toUpperCase())
  )
}
