-- AlterEnum
ALTER TYPE "AvailabilityStatus" ADD VALUE 'RESERVED';

-- AlterEnum
ALTER TYPE "DynamicFieldType" ADD VALUE 'SELECT';

-- DropIndex
DROP INDEX "PropertyFieldDefinition_key_key";

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "approximateAreaLabel" TEXT,
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "areaSqFt" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "country" TEXT NOT NULL DEFAULT 'India',
ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'INR',
ADD COLUMN     "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "state" TEXT NOT NULL DEFAULT 'Haryana';

-- AlterTable
ALTER TABLE "PropertyFieldDefinition" ADD COLUMN     "description" TEXT,
ADD COLUMN     "name" TEXT,
ADD COLUMN     "showOnPublic" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "PropertyMedia" ADD COLUMN     "altText" TEXT;

-- CreateTable
CREATE TABLE "PropertyFieldCategory" (
    "fieldDefinitionId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "PropertyFieldCategory_pkey" PRIMARY KEY ("fieldDefinitionId","categoryId")
);

-- CreateIndex
CREATE INDEX "PropertyFieldCategory_categoryId_idx" ON "PropertyFieldCategory"("categoryId");

-- CreateIndex
CREATE INDEX "Property_publicationStatus_deletedAt_createdAt_idx" ON "Property"("publicationStatus", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "Property_areaSqFt_idx" ON "Property"("areaSqFt");

-- CreateIndex
CREATE INDEX "Property_price_idx" ON "Property"("price");

-- CreateIndex
CREATE INDEX "PropertyFieldDefinition_key_isActive_idx" ON "PropertyFieldDefinition"("key", "isActive");

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyFieldCategory" ADD CONSTRAINT "PropertyFieldCategory_fieldDefinitionId_fkey" FOREIGN KEY ("fieldDefinitionId") REFERENCES "PropertyFieldDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyFieldCategory" ADD CONSTRAINT "PropertyFieldCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PropertyCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prevent duplicate active dynamic field keys while preserving deactivated historical definitions
CREATE UNIQUE INDEX "PropertyFieldDefinition_active_key_idx" ON "PropertyFieldDefinition"("key") WHERE "isActive" = true;

