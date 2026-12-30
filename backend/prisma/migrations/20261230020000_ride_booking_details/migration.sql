-- Choix du chauffeur, détails de la demande (passagers, handicap, animal),
-- course programmée, chauffeurs d'exemple. Migration additive.
ALTER TABLE "independent_drivers" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "rides" ADD COLUMN "passengers" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "needs" JSONB,
ADD COLUMN "scheduledAt" TIMESTAMP(3),
ADD COLUMN "preferredDriverKey" TEXT;
