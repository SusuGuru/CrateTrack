-- CreateEnum
CREATE TYPE "StockState" AS ENUM ('EMPTY', 'FILLED', 'AWAITING_REVIEW', 'APPROVED');

-- CreateEnum
CREATE TYPE "FarmerAction" AS ENUM ('ISSUE', 'RETURN');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'FIELD_SUPERVISOR';

-- AlterTable
ALTER TABLE "Crate" ADD COLUMN     "farmerId" TEXT,
ADD COLUMN     "stockState" "StockState" NOT NULL DEFAULT 'EMPTY',
ALTER COLUMN "custodianId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "plannerId" TEXT,
ADD COLUMN     "recipientId" TEXT;

-- AlterTable
ALTER TABLE "Observation" ADD COLUMN     "farmerAction" "FarmerAction",
ADD COLUMN     "farmerId" TEXT;

-- AlterTable
ALTER TABLE "Movement" ADD COLUMN     "farmerEventId" TEXT,
ADD COLUMN     "fromFarmerId" TEXT,
ADD COLUMN     "stockState" "StockState",
ADD COLUMN     "toFarmerId" TEXT,
ALTER COLUMN "toCustodianId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Farmer" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT,
    "siteId" TEXT NOT NULL,
    "supervisorId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Farmer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "supervisorId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "action" "FarmerAction" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FarmerEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerAllocation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "crateId" TEXT NOT NULL,
    "issuedEventId" TEXT NOT NULL,
    "issuedScanId" TEXT NOT NULL,
    "returnedEventId" TEXT,
    "returnedScanId" TEXT,

    CONSTRAINT "FarmerAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerCase" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "crateCode" TEXT,
    "kind" "CaseKind" NOT NULL,
    "evidence" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FarmerCase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Farmer_organizationId_supervisorId_siteId_idx" ON "Farmer"("organizationId", "supervisorId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "Farmer_organizationId_id_key" ON "Farmer"("organizationId", "id");

-- CreateIndex
CREATE INDEX "FarmerEvent_organizationId_farmerId_createdAt_idx" ON "FarmerEvent"("organizationId", "farmerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerEvent_organizationId_farmerId_id_key" ON "FarmerEvent"("organizationId", "farmerId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerAllocation_issuedScanId_key" ON "FarmerAllocation"("issuedScanId");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerAllocation_returnedScanId_key" ON "FarmerAllocation"("returnedScanId");

-- CreateIndex
CREATE INDEX "FarmerAllocation_organizationId_farmerId_returnedEventId_idx" ON "FarmerAllocation"("organizationId", "farmerId", "returnedEventId");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerAllocation_issuedEventId_crateId_key" ON "FarmerAllocation"("issuedEventId", "crateId");

-- CreateIndex
CREATE INDEX "FarmerCase_organizationId_farmerId_createdAt_idx" ON "FarmerCase"("organizationId", "farmerId", "createdAt");

-- AddForeignKey
ALTER TABLE "Crate" ADD CONSTRAINT "Crate_organizationId_farmerId_fkey" FOREIGN KEY ("organizationId", "farmerId") REFERENCES "Farmer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_organizationId_plannerId_fkey" FOREIGN KEY ("organizationId", "plannerId") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_organizationId_recipientId_fkey" FOREIGN KEY ("organizationId", "recipientId") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Farmer" ADD CONSTRAINT "Farmer_organizationId_siteId_fkey" FOREIGN KEY ("organizationId", "siteId") REFERENCES "Location"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Farmer" ADD CONSTRAINT "Farmer_organizationId_supervisorId_fkey" FOREIGN KEY ("organizationId", "supervisorId") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerEvent" ADD CONSTRAINT "FarmerEvent_organizationId_farmerId_fkey" FOREIGN KEY ("organizationId", "farmerId") REFERENCES "Farmer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerAllocation" ADD CONSTRAINT "FarmerAllocation_organizationId_farmerId_fkey" FOREIGN KEY ("organizationId", "farmerId") REFERENCES "Farmer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerAllocation" ADD CONSTRAINT "FarmerAllocation_organizationId_crateId_fkey" FOREIGN KEY ("organizationId", "crateId") REFERENCES "Crate"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerAllocation" ADD CONSTRAINT "FarmerAllocation_organizationId_farmerId_issuedEventId_fkey" FOREIGN KEY ("organizationId", "farmerId", "issuedEventId") REFERENCES "FarmerEvent"("organizationId", "farmerId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerAllocation" ADD CONSTRAINT "FarmerAllocation_organizationId_farmerId_returnedEventId_fkey" FOREIGN KEY ("organizationId", "farmerId", "returnedEventId") REFERENCES "FarmerEvent"("organizationId", "farmerId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerCase" ADD CONSTRAINT "FarmerCase_organizationId_farmerId_fkey" FOREIGN KEY ("organizationId", "farmerId") REFERENCES "Farmer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

