-- Activité de l'usager : trajets, commandes, courses moto, colis (migration additive)

-- CreateEnum
CREATE TYPE "ActivityKind" AS ENUM ('RIDE', 'ORDER', 'MOTO', 'PARCEL');

-- CreateEnum
CREATE TYPE "ActivityStatus" AS ENUM ('PENDING', 'ONGOING', 'COMPLETED', 'DELIVERED', 'CANCELLED');

-- CreateTable
CREATE TABLE "user_activities" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "countryId" TEXT NOT NULL DEFAULT 'KM',
    "kind" "ActivityKind" NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "priceMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "itemCount" INTEGER,
    "status" "ActivityStatus" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "details" JSONB,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_activities_reference_key" ON "user_activities"("reference");

-- CreateIndex
CREATE INDEX "user_activities_userId_occurredAt_idx" ON "user_activities"("userId", "occurredAt");

-- AddForeignKey
ALTER TABLE "user_activities" ADD CONSTRAINT "user_activities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
