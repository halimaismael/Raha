-- CreateTable
CREATE TABLE "rental_vehicles" (
    "id" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "helmet" BOOLEAN NOT NULL DEFAULT true,
    "pricePerHourMinor" INTEGER NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "rental_vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outings" (
    "id" TEXT NOT NULL,
    "hostId" TEXT,
    "hostName" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "zoneKey" TEXT NOT NULL,
    "zoneName" TEXT NOT NULL,
    "zoneLat" DOUBLE PRECISION NOT NULL,
    "zoneLng" DOUBLE PRECISION NOT NULL,
    "kind" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "vehicleId" TEXT,
    "vehicleName" TEXT,
    "hours" INTEGER NOT NULL DEFAULT 1,
    "priceMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT '',
    "inviteCode" TEXT NOT NULL,
    "maxMembers" INTEGER NOT NULL DEFAULT 10,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "outings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outing_members" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "distanceKm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastLat" DOUBLE PRECISION,
    "lastLng" DOUBLE PRECISION,
    "lastAt" TIMESTAMP(3),
    "vehicleId" TEXT,
    "vehicleName" TEXT,
    "priceMinor" INTEGER NOT NULL DEFAULT 0,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "outing_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outing_messages" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "userId" TEXT,
    "authorName" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "outing_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rental_vehicles_countryId_cityId_kind_idx" ON "rental_vehicles"("countryId", "cityId", "kind");
CREATE UNIQUE INDEX "outings_inviteCode_key" ON "outings"("inviteCode");
CREATE INDEX "outings_countryId_cityId_status_idx" ON "outings"("countryId", "cityId", "status");
CREATE UNIQUE INDEX "outing_members_outingId_userId_key" ON "outing_members"("outingId", "userId");
CREATE INDEX "outing_members_userId_idx" ON "outing_members"("userId");
CREATE INDEX "outing_messages_outingId_createdAt_idx" ON "outing_messages"("outingId", "createdAt");

-- AddForeignKey
ALTER TABLE "outing_members" ADD CONSTRAINT "outing_members_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outing_messages" ADD CONSTRAINT "outing_messages_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
