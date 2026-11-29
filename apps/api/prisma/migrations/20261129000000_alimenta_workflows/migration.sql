-- ALIMENTA: review workflow, reservations, verified foundations, donations, alerts and locations.
CREATE TYPE "PublicationStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
CREATE TYPE "ReservationStatus" AS ENUM ('RESERVED','COLLECTED','CANCELLED');
CREATE TYPE "DonationStatus" AS ENUM ('OFFERED','ACCEPTED','COLLECTED','CANCELLED');
ALTER TABLE "Product"
 ADD COLUMN "reviewStatus" "PublicationStatus" NOT NULL DEFAULT 'PENDING',
 ADD COLUMN "publishedAt" TIMESTAMP(3);
-- Preserve publication state of preexisting rows; public safety filters remain authoritative.
UPDATE "Product" SET "reviewStatus" = 'APPROVED' WHERE "active" = true;
ALTER TABLE "Business"
 ADD COLUMN "latitude" DOUBLE PRECISION,
 ADD COLUMN "longitude" DOUBLE PRECISION,
 ADD COLUMN "locationPublic" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "Reservation" (
 "id" UUID NOT NULL,
 "productId" UUID NOT NULL,
 "consumerId" UUID NOT NULL,
 "quantity" INTEGER NOT NULL,
 "unitPrice" DECIMAL(12,2) NOT NULL,
 "totalPrice" DECIMAL(12,2) NOT NULL,
 "status" "ReservationStatus" NOT NULL DEFAULT 'RESERVED',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 "collectedAt" TIMESTAMP(3),
 CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Foundation" (
 "id" UUID NOT NULL,
 "ownerId" UUID NOT NULL,
 "name" TEXT NOT NULL,
 "city" TEXT NOT NULL DEFAULT 'Medellín',
 "contactEmail" TEXT NOT NULL,
 "verified" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Foundation_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Donation" (
 "id" UUID NOT NULL,
 "productId" UUID NOT NULL,
 "foundationId" UUID NOT NULL,
 "quantity" INTEGER NOT NULL,
 "status" "DonationStatus" NOT NULL DEFAULT 'OFFERED',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 "collectedAt" TIMESTAMP(3),
 CONSTRAINT "Donation_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Notification" (
 "id" UUID NOT NULL,
 "userId" UUID NOT NULL,
 "title" TEXT NOT NULL,
 "body" TEXT NOT NULL,
 "read" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ProductReview" (
 "id" UUID NOT NULL,
 "productId" UUID NOT NULL,
 "reviewerId" UUID NOT NULL,
 "status" "PublicationStatus" NOT NULL,
 "reason" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Product_reviewStatus_idx" ON "Product"("reviewStatus");
CREATE INDEX "Reservation_consumerId_createdAt_idx" ON "Reservation"("consumerId","createdAt");
CREATE INDEX "Reservation_productId_status_idx" ON "Reservation"("productId","status");
CREATE UNIQUE INDEX "Foundation_ownerId_key" ON "Foundation"("ownerId");
CREATE INDEX "Donation_foundationId_status_idx" ON "Donation"("foundationId","status");
CREATE INDEX "Donation_productId_status_idx" ON "Donation"("productId","status");
CREATE INDEX "Notification_userId_read_createdAt_idx" ON "Notification"("userId","read","createdAt");
CREATE INDEX "ProductReview_productId_createdAt_idx" ON "ProductReview"("productId","createdAt");
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_consumerId_fkey" FOREIGN KEY ("consumerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Foundation" ADD CONSTRAINT "Foundation_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_foundationId_fkey" FOREIGN KEY ("foundationId") REFERENCES "Foundation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
