-- CreateTable
CREATE TABLE "BusinessSettings" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "businessName" TEXT NOT NULL DEFAULT 'Shreya Engineering Works',
    "subUnit" TEXT NOT NULL DEFAULT 'A Second Unit of Shyam Machine Shop',
    "ownerName" TEXT NOT NULL DEFAULT 'Er. Murari Sharma',
    "gstin" TEXT NOT NULL DEFAULT '',
    "contact" TEXT NOT NULL DEFAULT '+91 88263 55698',
    "cgstPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sgstPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "footerNote" TEXT NOT NULL DEFAULT 'Thank You Visit Again !!',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BusinessSettings_adminId_key" ON "BusinessSettings"("adminId");

-- CreateIndex
CREATE INDEX "BusinessSettings_adminId_idx" ON "BusinessSettings"("adminId");

-- AddForeignKey
ALTER TABLE "BusinessSettings" ADD CONSTRAINT "BusinessSettings_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
