-- CreateTable
CREATE TABLE "driver_applications" (
    "id" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "step" INTEGER NOT NULL DEFAULT 1,
    "birthDate" TIMESTAMP(3),
    "address" TEXT,
    "program" TEXT NOT NULL DEFAULT 'DRIVE',
    "vehicleOption" TEXT NOT NULL DEFAULT 'OWN',
    "vehicleType" TEXT NOT NULL DEFAULT 'VOITURE',
    "brand" TEXT,
    "model" TEXT,
    "year" INTEGER,
    "plate" TEXT,
    "color" TEXT,
    "seats" INTEGER NOT NULL DEFAULT 4,
    "vehicleId" TEXT,
    "acceptedTerms" BOOLEAN NOT NULL DEFAULT false,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "driver_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_documents" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fileData" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "rejectReason" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    CONSTRAINT "driver_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "driver_applications_driverId_key" ON "driver_applications"("driverId");
CREATE UNIQUE INDEX "driver_applications_reference_key" ON "driver_applications"("reference");
CREATE INDEX "driver_applications_status_idx" ON "driver_applications"("status");
CREATE UNIQUE INDEX "driver_documents_applicationId_kind_key" ON "driver_documents"("applicationId", "kind");

-- AddForeignKey
ALTER TABLE "driver_applications" ADD CONSTRAINT "driver_applications_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "independent_drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "driver_documents" ADD CONSTRAINT "driver_documents_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "driver_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
