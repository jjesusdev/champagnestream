-- AlterTable
ALTER TABLE "StremioAddon" ADD COLUMN     "healthScore" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "lastChecked" TIMESTAMP(3);
