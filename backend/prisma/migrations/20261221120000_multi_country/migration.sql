-- ============================================================
-- Multi-pays : le pays devient l'élément central du système.
--
-- 1. Tables countries / cities / services / service_countries / sms_logs
-- 2. Référentiel : 35 pays, leurs villes principales, le catalogue de
--    services (génériques = tous les pays, spécialisés = Comores)
-- 3. countryId sur usagers, agences, chauffeurs indépendants, véhicules,
--    trajets, réservations et demandes Raha Mwana. Valeur par défaut 'KM' :
--    TOUTES LES DONNÉES EXISTANTES SONT RATTACHÉES AUX COMORES.
-- 4. Prix : Float -> entier (unité mineure de la devise) + code devise.
--    Le KMF n'ayant pas de centimes, les montants existants sont conservés
--    tels quels (arrondis à l'unité).
-- 5. Super-admins : portée GLOBAL (existants) ou COUNTRY.
--
-- Migration non destructive : aucune ligne n'est supprimée.
-- ============================================================

-- CreateEnum
CREATE TYPE "ServiceCategory" AS ENUM ('GENERIC', 'SPECIALIZED');

-- CreateEnum
CREATE TYPE "SuperAdminScope" AS ENUM ('GLOBAL', 'COUNTRY');

-- CreateTable
CREATE TABLE "countries" (
    "id" TEXT NOT NULL,
    "iso3" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "flag" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "currencyDecimals" INTEGER NOT NULL,
    "dialCode" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "defaultLocale" TEXT NOT NULL,
    "languages" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "mapCenterLat" DOUBLE PRECISION NOT NULL,
    "mapCenterLng" DOUBLE PRECISION NOT NULL,
    "mapLatitudeDelta" DOUBLE PRECISION NOT NULL DEFAULT 0.3,
    "mapLongitudeDelta" DOUBLE PRECISION NOT NULL DEFAULT 0.3,
    "averageSpeedKmh" DOUBLE PRECISION NOT NULL DEFAULT 30,
    "paymentProviders" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "smsProvider" TEXT NOT NULL DEFAULT 'LOG',
    "smsUnitCostUsdCents" INTEGER,
    "driverDocuments" JSONB NOT NULL DEFAULT '[]',
    "weatherUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cities" (
    "id" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "minLat" DOUBLE PRECISION,
    "maxLat" DOUBLE PRECISION,
    "minLng" DOUBLE PRECISION,
    "maxLng" DOUBLE PRECISION,
    "averageSpeedKmh" DOUBLE PRECISION,
    "isCapital" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "services" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "ServiceCategory" NOT NULL,
    "uiType" TEXT NOT NULL,
    "purpose" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_countries" (
    "serviceId" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "service_countries_pkey" PRIMARY KEY ("serviceId","countryId")
);

-- CreateTable
CREATE TABLE "sms_logs" (
    "id" TEXT NOT NULL,
    "countryId" TEXT,
    "to" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "sent" BOOLEAN NOT NULL,
    "error" TEXT,
    "costUsdCents" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "countries_iso3_key" ON "countries"("iso3");

-- CreateIndex
CREATE UNIQUE INDEX "cities_countryId_name_key" ON "cities"("countryId", "name");

-- CreateIndex
CREATE INDEX "sms_logs_countryId_createdAt_idx" ON "sms_logs"("countryId", "createdAt");

-- CreateIndex

-- ------------------------------------------------------------
-- Référentiel (généré par scripts/generate-country-sql.js)
-- ------------------------------------------------------------
-- Pays
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('KM', 'COM', 'Comores', 'Comoros', '🇰🇲', 'KMF', 0, '+269', 'Indian/Comoro', 'fr', ARRAY['fr', 'ar', 'zdj']::TEXT[], true, -11.62, 43.32, 0.55, 0.4, 28, ARRAY['HOLLUPAY', 'MVOLA', 'HURI_MONEY']::TEXT[], 'GENERIC_HTTP', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, 'https://meteocomores.km/', CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('CU', 'CUB', 'Cuba', 'Cuba', '🇨🇺', 'CUP', 2, '+53', 'America/Havana', 'es', ARRAY['es']::TEXT[], true, 23.1136, -82.3666, 0.3, 0.3, 30, ARRAY['TRANSFERMOVIL', 'ENZONA']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('ER', 'ERI', 'Érythrée', 'Eritrea', '🇪🇷', 'ERN', 2, '+291', 'Africa/Asmara', 'en', ARRAY['ti', 'ar', 'en']::TEXT[], true, 15.3229, 38.9251, 0.3, 0.3, 30, ARRAY[]::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('SO', 'SOM', 'Somalie', 'Somalia', '🇸🇴', 'SOS', 2, '+252', 'Africa/Mogadishu', 'ar', ARRAY['so', 'ar']::TEXT[], true, 2.0469, 45.3182, 0.3, 0.3, 30, ARRAY['EVC_PLUS', 'ZAAD', 'SAHAL']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('LY', 'LBY', 'Libye', 'Libya', '🇱🇾', 'LYD', 3, '+218', 'Africa/Tripoli', 'ar', ARRAY['ar']::TEXT[], true, 32.8872, 13.1913, 0.3, 0.3, 30, ARRAY['SADAD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('YE', 'YEM', 'Yémen', 'Yemen', '🇾🇪', 'YER', 2, '+967', 'Asia/Aden', 'ar', ARRAY['ar']::TEXT[], true, 15.3694, 44.191, 0.3, 0.3, 30, ARRAY[]::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('BI', 'BDI', 'Burundi', 'Burundi', '🇧🇮', 'BIF', 0, '+257', 'Africa/Bujumbura', 'fr', ARRAY['rn', 'fr', 'en']::TEXT[], true, -3.3614, 29.3599, 0.3, 0.3, 30, ARRAY['ECOCASH', 'LUMICASH']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('CF', 'CAF', 'République centrafricaine', 'Central African Republic', '🇨🇫', 'XAF', 0, '+236', 'Africa/Bangui', 'fr', ARRAY['fr', 'sg']::TEXT[], true, 4.3947, 18.5582, 0.3, 0.3, 30, ARRAY['ORANGE_MONEY', 'MOOV_MONEY']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('TD', 'TCD', 'Tchad', 'Chad', '🇹🇩', 'XAF', 0, '+235', 'Africa/Ndjamena', 'fr', ARRAY['fr', 'ar']::TEXT[], true, 12.1348, 15.0557, 0.3, 0.3, 30, ARRAY['AIRTEL_MONEY', 'MOOV_MONEY']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('GW', 'GNB', 'Guinée-Bissau', 'Guinea-Bissau', '🇬🇼', 'XOF', 0, '+245', 'Africa/Bissau', 'pt', ARRAY['pt']::TEXT[], true, 11.8817, -15.617, 0.3, 0.3, 30, ARRAY['ORANGE_MONEY', 'MTN_MOMO']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('CG', 'COG', 'République du Congo', 'Republic of the Congo', '🇨🇬', 'XAF', 0, '+242', 'Africa/Brazzaville', 'fr', ARRAY['fr', 'ln', 'kg']::TEXT[], true, -4.2634, 15.2429, 0.3, 0.3, 30, ARRAY['MTN_MOMO', 'AIRTEL_MONEY']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('CD', 'COD', 'République démocratique du Congo', 'Democratic Republic of the Congo', '🇨🇩', 'CDF', 2, '+243', 'Africa/Kinshasa', 'fr', ARRAY['fr', 'ln', 'sw']::TEXT[], true, -4.4419, 15.2663, 0.3, 0.3, 30, ARRAY['MPESA', 'ORANGE_MONEY', 'AIRTEL_MONEY']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('GN', 'GIN', 'Guinée', 'Guinea', '🇬🇳', 'GNF', 0, '+224', 'Africa/Conakry', 'fr', ARRAY['fr']::TEXT[], true, 9.6412, -13.5784, 0.3, 0.3, 30, ARRAY['ORANGE_MONEY', 'MTN_MOMO']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('GQ', 'GNQ', 'Guinée équatoriale', 'Equatorial Guinea', '🇬🇶', 'XAF', 0, '+240', 'Africa/Malabo', 'es', ARRAY['es', 'fr', 'pt']::TEXT[], true, 3.7504, 8.7371, 0.3, 0.3, 30, ARRAY[]::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('CV', 'CPV', 'Cabo Verde', 'Cabo Verde', '🇨🇻', 'CVE', 2, '+238', 'Atlantic/Cape_Verde', 'pt', ARRAY['pt']::TEXT[], true, 14.933, -23.5133, 0.3, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('TG', 'TGO', 'Togo', 'Togo', '🇹🇬', 'XOF', 0, '+228', 'Africa/Lome', 'fr', ARRAY['fr']::TEXT[], true, 6.1375, 1.2123, 0.3, 0.3, 30, ARRAY['TMONEY', 'FLOOZ']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('BJ', 'BEN', 'Bénin', 'Benin', '🇧🇯', 'XOF', 0, '+229', 'Africa/Porto-Novo', 'fr', ARRAY['fr']::TEXT[], true, 6.3703, 2.3912, 0.3, 0.3, 30, ARRAY['MTN_MOMO', 'MOOV_MONEY']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('NE', 'NER', 'Niger', 'Niger', '🇳🇪', 'XOF', 0, '+227', 'Africa/Niamey', 'fr', ARRAY['fr', 'ha']::TEXT[], true, 13.5116, 2.1254, 0.3, 0.3, 30, ARRAY['AIRTEL_MONEY', 'MOOV_MONEY']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('ML', 'MLI', 'Mali', 'Mali', '🇲🇱', 'XOF', 0, '+223', 'Africa/Bamako', 'fr', ARRAY['fr', 'bm']::TEXT[], true, 12.6392, -8.0029, 0.3, 0.3, 30, ARRAY['ORANGE_MONEY', 'MOOV_MONEY', 'WAVE']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('SL', 'SLE', 'Sierra Leone', 'Sierra Leone', '🇸🇱', 'SLE', 2, '+232', 'Africa/Freetown', 'en', ARRAY['en']::TEXT[], true, 8.4657, -13.2317, 0.3, 0.3, 30, ARRAY['ORANGE_MONEY', 'AFRIMONEY']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('VA', 'VAT', 'État de la Cité du Vatican', 'Vatican City', '🇻🇦', 'EUR', 2, '+39', 'Europe/Vatican', 'it', ARRAY['it', 'la']::TEXT[], true, 41.9029, 12.4534, 0.02, 0.02, 20, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true},{"key":"TECHNICAL_INSPECTION","label":"Contrôle technique","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('SM', 'SMR', 'Saint-Marin', 'San Marino', '🇸🇲', 'EUR', 2, '+378', 'Europe/San_Marino', 'it', ARRAY['it']::TEXT[], true, 43.9424, 12.4578, 0.12, 0.12, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true},{"key":"TECHNICAL_INSPECTION","label":"Contrôle technique","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('LI', 'LIE', 'Liechtenstein', 'Liechtenstein', '🇱🇮', 'CHF', 2, '+423', 'Europe/Vaduz', 'de', ARRAY['de']::TEXT[], true, 47.141, 9.5209, 0.2, 0.15, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true},{"key":"TECHNICAL_INSPECTION","label":"Contrôle technique","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('NR', 'NRU', 'Nauru', 'Nauru', '🇳🇷', 'AUD', 2, '+674', 'Pacific/Nauru', 'en', ARRAY['en', 'na']::TEXT[], true, -0.5228, 166.9315, 0.06, 0.06, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('TV', 'TUV', 'Tuvalu', 'Tuvalu', '🇹🇻', 'AUD', 2, '+688', 'Pacific/Funafuti', 'en', ARRAY['en', 'tvl']::TEXT[], true, -8.5211, 179.1983, 0.1, 0.1, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('KI', 'KIR', 'Kiribati', 'Kiribati', '🇰🇮', 'AUD', 2, '+686', 'Pacific/Tarawa', 'en', ARRAY['en', 'gil']::TEXT[], true, 1.329, 172.979, 0.2, 0.2, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('PW', 'PLW', 'Palaos', 'Palau', '🇵🇼', 'USD', 2, '+680', 'Pacific/Palau', 'en', ARRAY['en', 'pau']::TEXT[], true, 7.3419, 134.4792, 0.3, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('FM', 'FSM', 'Micronésie', 'Micronesia', '🇫🇲', 'USD', 2, '+691', 'Pacific/Pohnpei', 'en', ARRAY['en']::TEXT[], true, 6.9248, 158.161, 0.3, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('MH', 'MHL', 'Îles Marshall', 'Marshall Islands', '🇲🇭', 'USD', 2, '+692', 'Pacific/Majuro', 'en', ARRAY['en', 'mh']::TEXT[], true, 7.0897, 171.3803, 0.15, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('WS', 'WSM', 'Samoa', 'Samoa', '🇼🇸', 'WST', 2, '+685', 'Pacific/Apia', 'en', ARRAY['sm', 'en']::TEXT[], true, -13.8333, -171.7667, 0.3, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('TO', 'TON', 'Tonga', 'Tonga', '🇹🇴', 'TOP', 2, '+676', 'Pacific/Tongatapu', 'en', ARRAY['to', 'en']::TEXT[], true, -21.1394, -175.2049, 0.3, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('SB', 'SLB', 'Îles Salomon', 'Solomon Islands', '🇸🇧', 'SBD', 2, '+677', 'Pacific/Guadalcanal', 'en', ARRAY['en']::TEXT[], true, -9.4456, 159.9729, 0.3, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('VU', 'VUT', 'Vanuatu', 'Vanuatu', '🇻🇺', 'VUV', 0, '+678', 'Pacific/Efate', 'en', ARRAY['bi', 'en', 'fr']::TEXT[], true, -17.7333, 168.3273, 0.3, 0.3, 30, ARRAY['CARD']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('ET', 'ETH', 'Éthiopie', 'Ethiopia', '🇪🇹', 'ETB', 2, '+251', 'Africa/Addis_Ababa', 'en', ARRAY['am', 'en']::TEXT[], true, 9.03, 38.74, 0.3, 0.3, 30, ARRAY['TELEBIRR', 'MPESA']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES ('SY', 'SYR', 'Syrie', 'Syria', '🇸🇾', 'SYP', 2, '+963', 'Asia/Damascus', 'ar', ARRAY['ar']::TEXT[], true, 33.5138, 36.2765, 0.3, 0.3, 30, ARRAY['SYRIATEL_CASH', 'MTN_CASH']::TEXT[], 'TWILIO', NULL, '[{"key":"ID_CARD","label":"Pièce d''identité","required":true},{"key":"DRIVING_LICENSE","label":"Permis de conduire","required":true},{"key":"VEHICLE_REGISTRATION","label":"Carte grise","required":true},{"key":"INSURANCE","label":"Attestation d''assurance","required":true}]'::jsonb, NULL, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;

-- Villes
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Moroni', -11.7042, 43.2402, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Mitsamiouli', -11.3833, 43.2833, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Foumbouni', -11.8833, 43.6167, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Mbéni', -11.5, 43.3833, false, 3) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Ouzioini', -11.6, 43.4, false, 4) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Mitsoudjé', -11.8, 43.28, false, 5) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Dembéni', -11.65, 43.4, false, 6) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Mutsamudu', -12.1675, 44.3994, false, 7) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KM', 'Fomboni', -12.28, 43.7425, false, 8) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CU', 'La Havane', 23.1136, -82.3666, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CU', 'Santiago de Cuba', 20.0247, -75.8219, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CU', 'Camagüey', 21.3808, -77.9169, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ER', 'Asmara', 15.3229, 38.9251, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ER', 'Keren', 15.7778, 38.4511, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ER', 'Massawa', 15.6097, 39.45, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SO', 'Mogadiscio', 2.0469, 45.3182, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SO', 'Hargeisa', 9.56, 44.065, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SO', 'Kismayo', -0.3582, 42.5454, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'LY', 'Tripoli', 32.8872, 13.1913, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'LY', 'Benghazi', 32.1167, 20.0667, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'LY', 'Misrata', 32.3754, 15.0925, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'YE', 'Sanaa', 15.3694, 44.191, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'YE', 'Aden', 12.7855, 45.0187, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'YE', 'Taïz', 13.5795, 44.0209, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'BI', 'Bujumbura', -3.3614, 29.3599, false, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'BI', 'Gitega', -3.4271, 29.9246, true, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'BI', 'Ngozi', -2.9075, 29.8306, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CF', 'Bangui', 4.3947, 18.5582, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CF', 'Bimbo', 4.2567, 18.4158, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CF', 'Berbérati', 4.2612, 15.7922, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TD', 'N''Djaména', 12.1348, 15.0557, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TD', 'Moundou', 8.5667, 16.0833, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TD', 'Abéché', 13.8292, 20.8324, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GW', 'Bissau', 11.8817, -15.617, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GW', 'Bafatá', 12.1667, -14.6667, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GW', 'Gabú', 12.2833, -14.2167, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CG', 'Brazzaville', -4.2634, 15.2429, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CG', 'Pointe-Noire', -4.7692, 11.8664, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CG', 'Dolisie', -4.1983, 12.6667, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CD', 'Kinshasa', -4.4419, 15.2663, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CD', 'Lubumbashi', -11.6876, 27.5026, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CD', 'Goma', -1.6585, 29.2203, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CD', 'Kisangani', 0.5153, 25.191, false, 3) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GN', 'Conakry', 9.6412, -13.5784, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GN', 'Kankan', 10.3854, -9.3057, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GN', 'Labé', 11.3182, -12.2833, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GQ', 'Malabo', 3.7504, 8.7371, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'GQ', 'Bata', 1.8639, 9.7658, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CV', 'Praia', 14.933, -23.5133, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'CV', 'Mindelo', 16.8901, -24.9804, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TG', 'Lomé', 6.1375, 1.2123, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TG', 'Sokodé', 8.9833, 1.1333, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TG', 'Kara', 9.5511, 1.1861, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'BJ', 'Cotonou', 6.3703, 2.3912, false, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'BJ', 'Porto-Novo', 6.4969, 2.6289, true, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'BJ', 'Parakou', 9.3372, 2.6303, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'NE', 'Niamey', 13.5116, 2.1254, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'NE', 'Zinder', 13.805, 8.9883, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'NE', 'Maradi', 13.5, 7.1017, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ML', 'Bamako', 12.6392, -8.0029, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ML', 'Sikasso', 11.3176, -5.6665, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ML', 'Ségou', 13.4317, -6.2157, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SL', 'Freetown', 8.4657, -13.2317, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SL', 'Bo', 7.9647, -11.7383, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SL', 'Kenema', 7.8767, -11.1875, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'VA', 'Cité du Vatican', 41.9029, 12.4534, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SM', 'Saint-Marin', 43.9424, 12.4578, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SM', 'Serravalle', 43.9683, 12.4811, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SM', 'Borgo Maggiore', 43.9415, 12.4485, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'LI', 'Vaduz', 47.141, 9.5209, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'LI', 'Schaan', 47.165, 9.5096, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'NR', 'Yaren', -0.5477, 166.9209, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TV', 'Funafuti', -8.5211, 179.1983, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'KI', 'Tarawa-Sud', 1.329, 172.979, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'PW', 'Koror', 7.3419, 134.4792, false, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'PW', 'Ngerulmud', 7.5006, 134.6242, true, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'FM', 'Palikir', 6.9248, 158.161, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'FM', 'Kolonia', 6.9639, 158.2081, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'FM', 'Weno', 7.45, 151.85, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'MH', 'Majuro', 7.0897, 171.3803, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'MH', 'Ebeye', 8.78, 167.7378, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'WS', 'Apia', -13.8333, -171.7667, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'WS', 'Salelologa', -13.7333, -172.2167, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TO', 'Nuku''alofa', -21.1394, -175.2049, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'TO', 'Neiafu', -18.65, -173.9833, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SB', 'Honiara', -9.4456, 159.9729, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SB', 'Auki', -8.7676, 160.7034, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SB', 'Gizo', -8.103, 156.8419, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'VU', 'Port-Vila', -17.7333, 168.3273, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'VU', 'Luganville', -15.5333, 167.1667, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ET', 'Addis-Abeba', 9.03, 38.74, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ET', 'Dire Dawa', 9.6009, 41.8501, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ET', 'Bahir Dar', 11.5742, 37.3614, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'ET', 'Mekele', 13.4967, 39.4753, false, 3) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SY', 'Damas', 33.5138, 36.2765, true, 0) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SY', 'Alep', 36.2021, 37.1343, false, 1) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SY', 'Homs', 34.7324, 36.7137, false, 2) ON CONFLICT ("countryId", "name") DO NOTHING;
INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, 'SY', 'Lattaquié', 35.5317, 35.7915, false, 3) ON CONFLICT ("countryId", "name") DO NOTHING;

-- Services
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('DEPLACEMENTS', 'Déplacements (course)', 'GENERIC'::"ServiceCategory", 'BUS', NULL, 10) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('TAXI', 'Taxi', 'GENERIC'::"ServiceCategory", 'VOITURE', 'Course en taxi', 20) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('LOCATION', 'Location', 'GENERIC'::"ServiceCategory", 'VOITURE', 'Location de véhicule', 30) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('LIVRAISON', 'Livraison — Maya Express', 'GENERIC'::"ServiceCategory", 'CAMION', 'Livraison de colis', 40) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('TRANSFERT', 'Transfert aéroport', 'GENERIC'::"ServiceCategory", 'VOITURE', 'Transfert aéroport', 50) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('ELEGANCE', 'Élégance', 'SPECIALIZED'::"ServiceCategory", 'VOITURE', 'Voyage professionnel', 60) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('NOCES', 'Noces', 'SPECIALIZED'::"ServiceCategory", 'VOITURE', 'Mariage / cérémonie', 70) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('COURSES', 'Courses — Maya Market', 'SPECIALIZED'::"ServiceCategory", 'VOITURE', 'Course en ville', 80) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('VOYAGE', 'Voyage', 'SPECIALIZED'::"ServiceCategory", 'BUS', NULL, 90) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('VOYAGO', 'VoyaGO', 'SPECIALIZED'::"ServiceCategory", 'BUS', NULL, 100) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('MWANA', 'Maya Mwana', 'SPECIALIZED'::"ServiceCategory", 'VOITURE', 'Accompagnement scolaire', 110) ON CONFLICT ("id") DO NOTHING;
INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES ('EXCURSIONS', 'Excursions', 'SPECIALIZED'::"ServiceCategory", 'MAP', NULL, 120) ON CONFLICT ("id") DO NOTHING;

-- Services activés par pays (génériques : tous les pays ; spécialisés : Comores)
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'CU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'ER') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'SO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'LY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'YE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'BI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'CF') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'TD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'GW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'CG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'CD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'GN') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'GQ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'CV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'TG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'BJ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'NE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'ML') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'SL') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'VA') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'SM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'LI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'NR') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'TV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'KI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'PW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'FM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'MH') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'WS') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'TO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'SB') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'VU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'ET') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('DEPLACEMENTS', 'SY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'CU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'ER') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'SO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'LY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'YE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'BI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'CF') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'TD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'GW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'CG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'CD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'GN') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'GQ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'CV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'TG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'BJ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'NE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'ML') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'SL') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'VA') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'SM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'LI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'NR') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'TV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'KI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'PW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'FM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'MH') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'WS') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'TO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'SB') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'VU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'ET') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TAXI', 'SY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'CU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'ER') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'SO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'LY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'YE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'BI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'CF') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'TD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'GW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'CG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'CD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'GN') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'GQ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'CV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'TG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'BJ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'NE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'ML') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'SL') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'VA') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'SM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'LI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'NR') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'TV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'KI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'PW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'FM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'MH') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'WS') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'TO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'SB') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'VU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'ET') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LOCATION', 'SY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'CU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'ER') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'SO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'LY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'YE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'BI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'CF') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'TD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'GW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'CG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'CD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'GN') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'GQ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'CV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'TG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'BJ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'NE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'ML') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'SL') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'VA') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'SM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'LI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'NR') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'TV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'KI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'PW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'FM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'MH') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'WS') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'TO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'SB') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'VU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'ET') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('LIVRAISON', 'SY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'CU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'ER') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'SO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'LY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'YE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'BI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'CF') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'TD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'GW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'CG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'CD') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'GN') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'GQ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'CV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'TG') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'BJ') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'NE') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'ML') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'SL') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'VA') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'SM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'LI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'NR') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'TV') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'KI') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'PW') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'FM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'MH') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'WS') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'TO') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'SB') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'VU') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'ET') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('TRANSFERT', 'SY') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('ELEGANCE', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('NOCES', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('COURSES', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('VOYAGE', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('VOYAGO', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('MWANA', 'KM') ON CONFLICT DO NOTHING;
INSERT INTO "service_countries" ("serviceId", "countryId") VALUES ('EXCURSIONS', 'KM') ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- Rattachement de l'existant aux Comores (DEFAULT 'KM')
-- ------------------------------------------------------------

-- AlterTable
ALTER TABLE "users" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'KM';

-- AlterTable
ALTER TABLE "agencies" ADD COLUMN "cityId" TEXT,
ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'KM';

-- Les agences existantes sont reliées à leur ville comorienne quand le nom correspond
UPDATE "agencies" a SET "cityId" = c."id"
FROM "cities" c
WHERE c."countryId" = 'KM' AND lower(trim(a."city")) = lower(c."name");

-- AlterTable
ALTER TABLE "independent_drivers" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'KM';

-- AlterTable
ALTER TABLE "mwana_requests" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'KM';

-- AlterTable
ALTER TABLE "super_admins" ADD COLUMN "countryId" TEXT,
ADD COLUMN "scope" "SuperAdminScope" NOT NULL DEFAULT 'GLOBAL';

-- ------------------------------------------------------------
-- Montants : entiers en unité mineure + devise
-- ------------------------------------------------------------

-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'KM',
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'KMF',
ALTER COLUMN "basePrice" SET DATA TYPE INTEGER USING ROUND("basePrice")::INTEGER,
ALTER COLUMN "pricePerKm" SET DATA TYPE INTEGER USING ROUND("pricePerKm")::INTEGER;

-- AlterTable
ALTER TABLE "trips" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'KM',
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'KMF',
ALTER COLUMN "pricePerSeat" SET DATA TYPE INTEGER USING ROUND("pricePerSeat")::INTEGER;

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN "countryId" TEXT NOT NULL DEFAULT 'KM',
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'KMF',
ALTER COLUMN "totalPrice" SET DATA TYPE INTEGER USING ROUND("totalPrice")::INTEGER;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'KMF',
ADD COLUMN "phoneNumber" TEXT,
ALTER COLUMN "amount" SET DATA TYPE INTEGER USING ROUND("amount")::INTEGER;

-- AlterTable
ALTER TABLE "driver_pricing" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'KMF',
ALTER COLUMN "amount" SET DATA TYPE INTEGER USING ROUND("amount")::INTEGER;

-- CreateIndex
CREATE INDEX "bookings_countryId_createdAt_idx" ON "bookings"("countryId", "createdAt");

-- ------------------------------------------------------------
-- Clés étrangères
-- ------------------------------------------------------------

-- AddForeignKey
ALTER TABLE "cities" ADD CONSTRAINT "cities_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "service_countries" ADD CONSTRAINT "service_countries_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "service_countries" ADD CONSTRAINT "service_countries_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "sms_logs" ADD CONSTRAINT "sms_logs_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "agencies" ADD CONSTRAINT "agencies_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "agencies" ADD CONSTRAINT "agencies_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "super_admins" ADD CONSTRAINT "super_admins_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "independent_drivers" ADD CONSTRAINT "independent_drivers_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "mwana_requests" ADD CONSTRAINT "mwana_requests_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
