-- AlterTable
ALTER TABLE "Product" ADD COLUMN "barcode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");

-- CHECK constraint (เขียนเอง): ไม่มีบาร์โค้ดให้เก็บเป็น NULL ไม่ใช่ข้อความว่าง
ALTER TABLE "Product" ADD CONSTRAINT "Product_barcode_check" CHECK ("barcode" IS NULL OR btrim("barcode") <> '');
