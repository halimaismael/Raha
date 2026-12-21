-- ============================================================
-- Courses à la demande (type Uber/Bolt) : tarifs par pays/ville,
-- attribution automatique au chauffeur le plus proche, suivi en direct,
-- notes, SOS, partage du trajet, codes promo, reçus.
-- Migration purement additive : aucune table existante n'est modifiée en
-- dehors de l'ajout de colonnes de notes (valeurs par défaut).
-- ============================================================

-- Références lisibles des courses : RAHA-RD-00000001
CREATE SEQUENCE IF NOT EXISTS raha_ride_ref_seq START 1;

-- CreateEnum
CREATE TYPE "RideStatus" AS ENUM ('SEARCHING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_DRIVER');

-- CreateEnum
CREATE TYPE "RideOfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RideActor" AS ENUM ('PASSENGER', 'DRIVER', 'SYSTEM');

-- CreateEnum
CREATE TYPE "PromoDiscountType" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "SosStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "ratingAvg" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "independent_drivers" ADD COLUMN     "ratingAvg" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "drivers" ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "fare_rules" (
    "id" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "cityId" TEXT,
    "vehicleType" "VehicleType" NOT NULL,
    "currency" TEXT NOT NULL,
    "baseFare" INTEGER NOT NULL,
    "perKm" INTEGER NOT NULL,
    "perMinute" INTEGER NOT NULL,
    "minimumFare" INTEGER NOT NULL,
    "bookingFee" INTEGER NOT NULL DEFAULT 0,
    "cancellationFee" INTEGER NOT NULL DEFAULT 0,
    "freeCancellationMinutes" INTEGER NOT NULL DEFAULT 2,
    "roundingUnit" INTEGER NOT NULL DEFAULT 1,
    "surgeEnabled" BOOLEAN NOT NULL DEFAULT true,
    "maxSurgeX100" INTEGER NOT NULL DEFAULT 200,
    "manualSurgeX100" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fare_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_settings" (
    "countryId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "offerTimeoutSec" INTEGER NOT NULL DEFAULT 20,
    "searchRadiusKm" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "maxSearchRadiusKm" DOUBLE PRECISION NOT NULL DEFAULT 15,
    "maxOffers" INTEGER NOT NULL DEFAULT 10,
    "searchTimeoutSec" INTEGER NOT NULL DEFAULT 180,
    "locationStaleSec" INTEGER NOT NULL DEFAULT 120,
    "commissionPercent" INTEGER NOT NULL DEFAULT 15,
    "emergencyNumber" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ride_settings_pkey" PRIMARY KEY ("countryId")
);

-- CreateTable
CREATE TABLE "driver_presence" (
    "id" TEXT NOT NULL,
    "independentDriverId" TEXT,
    "driverId" TEXT,
    "countryId" TEXT NOT NULL,
    "vehicleId" TEXT,
    "vehicleType" "VehicleType",
    "online" BOOLEAN NOT NULL DEFAULT false,
    "onlineSince" TIMESTAMP(3),
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "heading" DOUBLE PRECISION,
    "speedKmh" DOUBLE PRECISION,
    "locationUpdatedAt" TIMESTAMP(3),
    "currentRideId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "driver_presence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rides" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "cityName" TEXT,
    "vehicleType" "VehicleType" NOT NULL,
    "status" "RideStatus" NOT NULL DEFAULT 'SEARCHING',
    "pickupName" TEXT,
    "pickupLat" DOUBLE PRECISION NOT NULL,
    "pickupLng" DOUBLE PRECISION NOT NULL,
    "pickupNote" TEXT,
    "dropoffName" TEXT,
    "dropoffLat" DOUBLE PRECISION NOT NULL,
    "dropoffLng" DOUBLE PRECISION NOT NULL,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "baseFare" INTEGER NOT NULL,
    "distanceFare" INTEGER NOT NULL,
    "timeFare" INTEGER NOT NULL,
    "bookingFee" INTEGER NOT NULL DEFAULT 0,
    "surgeX100" INTEGER NOT NULL DEFAULT 100,
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "totalPrice" INTEGER NOT NULL,
    "finalPrice" INTEGER,
    "cancellationFee" INTEGER,
    "promoCodeId" TEXT,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH_ON_BOARD',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "independentDriverId" TEXT,
    "driverId" TEXT,
    "vehicleId" TEXT,
    "pickupPin" TEXT NOT NULL,
    "shareToken" TEXT NOT NULL,
    "offersCount" INTEGER NOT NULL DEFAULT 0,
    "cancelledBy" "RideActor",
    "cancelReason" TEXT,
    "actualDistanceKm" DOUBLE PRECISION,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "arrivedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_offers" (
    "id" TEXT NOT NULL,
    "rideId" TEXT NOT NULL,
    "independentDriverId" TEXT,
    "driverId" TEXT,
    "vehicleId" TEXT,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "status" "RideOfferStatus" NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "ride_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_locations" (
    "id" TEXT NOT NULL,
    "rideId" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "heading" DOUBLE PRECISION,
    "speedKmh" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ride_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_ratings" (
    "id" TEXT NOT NULL,
    "rideId" TEXT NOT NULL,
    "author" "RideActor" NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ride_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_codes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "countryId" TEXT,
    "discountType" "PromoDiscountType" NOT NULL,
    "value" INTEGER NOT NULL,
    "currency" TEXT,
    "maxDiscount" INTEGER,
    "minFare" INTEGER,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "maxUses" INTEGER,
    "maxUsesPerUser" INTEGER NOT NULL DEFAULT 1,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "firstRideOnly" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_redemptions" (
    "id" TEXT NOT NULL,
    "promoCodeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rideId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promo_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sos_alerts" (
    "id" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "rideId" TEXT,
    "bookingId" TEXT,
    "raisedBy" "RideActor" NOT NULL,
    "userId" TEXT,
    "independentDriverId" TEXT,
    "driverId" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "message" TEXT,
    "status" "SosStatus" NOT NULL DEFAULT 'OPEN',
    "handledBy" TEXT,
    "resolutionNote" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sos_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fare_rules_countryId_cityId_vehicleType_key" ON "fare_rules"("countryId", "cityId", "vehicleType");

-- CreateIndex
CREATE UNIQUE INDEX "driver_presence_independentDriverId_key" ON "driver_presence"("independentDriverId");

-- CreateIndex
CREATE UNIQUE INDEX "driver_presence_driverId_key" ON "driver_presence"("driverId");

-- CreateIndex
CREATE INDEX "driver_presence_countryId_online_idx" ON "driver_presence"("countryId", "online");

-- CreateIndex
CREATE UNIQUE INDEX "rides_reference_key" ON "rides"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "rides_shareToken_key" ON "rides"("shareToken");

-- CreateIndex
CREATE INDEX "rides_countryId_status_idx" ON "rides"("countryId", "status");

-- CreateIndex
CREATE INDEX "rides_userId_requestedAt_idx" ON "rides"("userId", "requestedAt");

-- CreateIndex
CREATE INDEX "rides_independentDriverId_requestedAt_idx" ON "rides"("independentDriverId", "requestedAt");

-- CreateIndex
CREATE INDEX "rides_driverId_requestedAt_idx" ON "rides"("driverId", "requestedAt");

-- CreateIndex
CREATE INDEX "ride_offers_rideId_status_idx" ON "ride_offers"("rideId", "status");

-- CreateIndex
CREATE INDEX "ride_offers_status_expiresAt_idx" ON "ride_offers"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "ride_offers_independentDriverId_status_idx" ON "ride_offers"("independentDriverId", "status");

-- CreateIndex
CREATE INDEX "ride_offers_driverId_status_idx" ON "ride_offers"("driverId", "status");

-- CreateIndex
CREATE INDEX "ride_locations_rideId_createdAt_idx" ON "ride_locations"("rideId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ride_ratings_rideId_author_key" ON "ride_ratings"("rideId", "author");

-- CreateIndex
CREATE UNIQUE INDEX "promo_codes_code_key" ON "promo_codes"("code");

-- CreateIndex
CREATE UNIQUE INDEX "promo_redemptions_rideId_key" ON "promo_redemptions"("rideId");

-- CreateIndex
CREATE INDEX "promo_redemptions_promoCodeId_userId_idx" ON "promo_redemptions"("promoCodeId", "userId");

-- CreateIndex
CREATE INDEX "sos_alerts_countryId_status_createdAt_idx" ON "sos_alerts"("countryId", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "fare_rules" ADD CONSTRAINT "fare_rules_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fare_rules" ADD CONSTRAINT "fare_rules_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_settings" ADD CONSTRAINT "ride_settings_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "promo_codes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_independentDriverId_fkey" FOREIGN KEY ("independentDriverId") REFERENCES "independent_drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_offers" ADD CONSTRAINT "ride_offers_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_locations" ADD CONSTRAINT "ride_locations_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_ratings" ADD CONSTRAINT "ride_ratings_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "promo_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sos_alerts" ADD CONSTRAINT "sos_alerts_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sos_alerts" ADD CONSTRAINT "sos_alerts_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "rides"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Une seule grille "pays entier" (sans ville) par type de véhicule
CREATE UNIQUE INDEX "fare_rules_country_level_key" ON "fare_rules"("countryId", "vehicleType") WHERE "cityId" IS NULL;
