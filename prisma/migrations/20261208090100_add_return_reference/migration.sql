-- AlterTable
ALTER TABLE "StockTransaction" ADD COLUMN "returnOfId" TEXT;

-- CreateIndex
CREATE INDEX "StockTransaction_returnOfId_idx" ON "StockTransaction"("returnOfId");

-- CreateIndex (หน้าประวัติเรียงและกรองตามวันที่)
CREATE INDEX "StockTransaction_createdAt_idx" ON "StockTransaction"("createdAt");

-- AddForeignKey
ALTER TABLE "StockTransaction" ADD CONSTRAINT "StockTransaction_returnOfId_fkey" FOREIGN KEY ("returnOfId") REFERENCES "StockTransaction"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- CHECK constraints (เขียนเอง): รายการรับคืนต้องอ้างรายการเบิก และการปรับยอดต้องมีเหตุผล
ALTER TABLE "StockTransaction" ADD CONSTRAINT "StockTransaction_returnOf_check"
  CHECK (("type" = 'RETURN') = ("returnOfId" IS NOT NULL));
ALTER TABLE "StockTransaction" ADD CONSTRAINT "StockTransaction_adjust_note_check"
  CHECK ("type" NOT IN ('ADJUST_IN', 'ADJUST_OUT') OR ("note" IS NOT NULL AND btrim("note") <> ''));
