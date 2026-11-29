-- Las reservas tienen un plazo finito y se libera automáticamente su inventario.
-- Se aplica a reservas anteriores un plazo de 120 minutos desde su creación.
ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

ALTER TABLE "Reservation"
  ADD COLUMN "expiresAt" TIMESTAMP(3);

UPDATE "Reservation"
SET "expiresAt" = "createdAt" + INTERVAL '120 minutes'
WHERE "expiresAt" IS NULL;

ALTER TABLE "Reservation"
  ALTER COLUMN "expiresAt" SET NOT NULL;

CREATE INDEX "Reservation_status_expiresAt_idx"
  ON "Reservation"("status", "expiresAt");
