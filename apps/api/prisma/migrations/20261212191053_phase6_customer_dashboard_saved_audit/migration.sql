-- AlterTable
ALTER TABLE "User" ADD COLUMN     "deletionReason" TEXT;

-- CreateIndex
CREATE INDEX "SavedProperty_userId_createdAt_idx" ON "SavedProperty"("userId", "createdAt");
