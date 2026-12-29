-- CreateTable
CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "receiptDate" TIMESTAMP(3) NOT NULL,
    "customerName" TEXT NOT NULL DEFAULT '',
    "customerPhone" TEXT NOT NULL DEFAULT '',
    "businessName" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL DEFAULT '',
    "gstin" TEXT NOT NULL DEFAULT '',
    "businessContact" TEXT NOT NULL DEFAULT '',
    "subUnit" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "receiptStatus" TEXT NOT NULL DEFAULT 'issued',
    "items" JSONB NOT NULL,
    "subtotal" DOUBLE PRECISION NOT NULL,
    "cgstPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sgstPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cgstAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sgstAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "clientUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Receipt_adminId_receiptDate_idx" ON "Receipt"("adminId", "receiptDate");

-- CreateIndex
CREATE INDEX "Receipt_adminId_deletedAt_idx" ON "Receipt"("adminId", "deletedAt");

-- CreateIndex
CREATE INDEX "Receipt_invoiceNo_idx" ON "Receipt"("invoiceNo");

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_adminId_idempotencyKey_key" ON "Receipt"("adminId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
