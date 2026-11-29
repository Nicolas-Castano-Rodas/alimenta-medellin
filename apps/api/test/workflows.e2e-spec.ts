import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { Test } from "@nestjs/testing";
import { ValidationPipe, type INestApplication } from "@nestjs/common";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { ReservationsService } from "../src/reservations/reservations.service.js";

describe("ALIMENTA workflows (PostgreSQL e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const suffix = randomUUID().slice(0, 8);
  const password = "OnlyForIsolatedCITest2026!";
  let merchantToken = "";
  let consumerToken = "";
  let foundationToken = "";
  let adminToken = "";

  beforeAll(async () => {
    if (process.env.ALIMENTA_E2E_DB !== "true") {
      throw new Error(
        "E2E bloqueado: configura ALIMENTA_E2E_DB=true SOLO con PostgreSQL descartable.",
      );
    }
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true, forbidNonWhitelisted: true, transform: true,
    }));
    await app.init();
    prisma = app.get(PrismaService);

    async function registerAndLogin(label: string) {
      const email = "e2e-" + label + "-" + suffix + "@example.com";
      const registered = await request(app.getHttpServer())
        .post("/auth/register")
        .send({ name: "E2E " + label, email, password })
        .expect(201);
      const logged = await request(app.getHttpServer())
        .post("/auth/login").send({ email, password }).expect(200);
      return { id: registered.body.user.id as string,
        token: logged.body.access_token as string, email };
    }
    const merchant = await registerAndLogin("merchant");
    const consumer = await registerAndLogin("consumer");
    const foundation = await registerAndLogin("foundation");
    const admin = await registerAndLogin("admin");
    await prisma.user.update({
      where: { id: admin.id }, data: { role: "ADMIN" },
    });
    const adminLogin = await request(app.getHttpServer())
      .post("/auth/login").send({ email: admin.email, password }).expect(200);
    merchantToken = merchant.token;
    consumerToken = consumer.token;
    foundationToken = foundation.token;
    adminToken = adminLogin.body.access_token as string;
  });

  afterAll(async () => { if (app) await app.close(); });

  it("realiza verificación, publicación, reserva, recogida y donación sin escapar los permisos", async () => {
    await request(app.getHttpServer()).get("/health").expect(200);

    const business = await request(app.getHttpServer())
      .post("/businesses").set("Authorization", "Bearer " + merchantToken)
      .send({ name: "Panaderia E2E " + suffix, address: "Calle 10 #20-30", city: "Medellín" })
      .expect(201);
    const businessId = business.body.id as string;
    expect(business.body.verified).toBe(false);

    await request(app.getHttpServer())
      .patch("/admin/businesses/" + businessId + "/verify")
      .set("Authorization", "Bearer " + consumerToken).expect(403);

    await request(app.getHttpServer())
      .patch("/admin/businesses/" + businessId + "/verify")
      .set("Authorization", "Bearer " + adminToken).expect(200);

    const foundation = await request(app.getHttpServer())
      .post("/foundations").set("Authorization", "Bearer " + foundationToken)
      .send({ name: "Fundacion E2E " + suffix, city: "Medellín",
        contactEmail: "contact-" + suffix + "@example.com" }).expect(201);
    const foundationId = foundation.body.id as string;

    await request(app.getHttpServer())
      .patch("/admin/foundations/" + foundationId + "/verify")
      .set("Authorization", "Bearer " + adminToken).expect(200);

    const created = await request(app.getHttpServer())
      .post("/products").set("Authorization", "Bearer " + merchantToken)
      .send({ name: "Combo E2E " + suffix, description: "Producto para pruebas E2E",
        category: "Panaderia", price: 5000, originalPrice: 10000, quantity: 9,
        unit: "paquete", businessId }).expect(201);
    const productId = created.body.id as string;
    expect(created.body.active).toBe(false);

    await request(app.getHttpServer())
      .patch("/products/" + productId + "/food-safety")
      .set("Authorization", "Bearer " + merchantToken)
      .send({ dateType: "NOT_APPLICABLE", expirationDate: null,
        storageCondition: "AMBIENT", batchNumber: "E2E-LOTE" }).expect(200);

    const pending = await request(app.getHttpServer())
      .get("/admin/products/pending")
      .set("Authorization", "Bearer " + adminToken).expect(200);
    expect(pending.body.some((p: { id: string }) => p.id === productId)).toBe(true);

    await request(app.getHttpServer())
      .patch("/admin/products/" + productId + "/approve")
      .set("Authorization", "Bearer " + consumerToken).expect(403);

    const approved = await request(app.getHttpServer())
      .patch("/admin/products/" + productId + "/approve")
      .set("Authorization", "Bearer " + adminToken).expect(200);
    expect(approved.body.product.active).toBe(true);

    const publicProducts = await request(app.getHttpServer()).get("/products").expect(200);
    expect(publicProducts.body.some((p: { id: string }) => p.id === productId)).toBe(true);

    const reserve = await request(app.getHttpServer())
      .post("/reservations").set("Authorization", "Bearer " + consumerToken)
      .send({ productId, quantity: 2 }).expect(201);
    const reservationId = reserve.body.id as string;
    const code = reserve.body.pickupCode as string;
    expect(code).toMatch(/^[A-F0-9]{12}$/);

    const reservations = await request(app.getHttpServer())
      .get("/reservations/mine").set("Authorization", "Bearer " + consumerToken).expect(200);
    expect(reservations.body.some((r: { id: string; pickupCode: string }) =>
      r.id === reservationId && r.pickupCode === code)).toBe(true);

    await request(app.getHttpServer())
      .patch("/reservations/" + reservationId + "/collect")
      .set("Authorization", "Bearer " + consumerToken)
      .send({ code }).expect(404);

    await request(app.getHttpServer())
      .patch("/reservations/" + reservationId + "/collect")
      .set("Authorization", "Bearer " + merchantToken)
      .send({ code }).expect(200);

    await request(app.getHttpServer())
      .patch("/reservations/" + reservationId + "/cancel")
      .set("Authorization", "Bearer " + consumerToken).expect(404);

    // La reserva vence y devuelve existencias una sola vez.
    const expiring = await request(app.getHttpServer())
      .post("/reservations").set("Authorization", "Bearer " + consumerToken)
      .send({ productId, quantity: 1 }).expect(201);
    const expiringId = expiring.body.id as string;
    const stockWhileHeld = (await prisma.product.findUniqueOrThrow({
      where: { id: productId }, select: { quantity: true },
    })).quantity;
    await prisma.reservation.update({
      where: { id: expiringId },
      data: { expiresAt: new Date("2020-01-01T00:00:00Z") },
    });
    await request(app.getHttpServer())
      .patch("/reservations/" + expiringId + "/collect")
      .set("Authorization", "Bearer " + merchantToken)
      .send({ code: expiring.body.pickupCode }).expect(404);

    const reservationService = app.get(ReservationsService);
    expect(await reservationService.releaseExpiredReservations()).toBe(1);
    expect(await reservationService.releaseExpiredReservations()).toBe(0);
    const expired = await prisma.reservation.findUniqueOrThrow({
      where: { id: expiringId }, select: { status: true },
    });
    expect(expired.status).toBe("EXPIRED");
    const stockAfterExpiry = (await prisma.product.findUniqueOrThrow({
      where: { id: productId }, select: { quantity: true },
    })).quantity;
    expect(stockAfterExpiry).toBe(stockWhileHeld + 1);

    const donation = await request(app.getHttpServer())
      .post("/donations").set("Authorization", "Bearer " + merchantToken)
      .send({ productId, foundationId, quantity: 2 }).expect(201);
    const donationId = donation.body.id as string;
    expect(donation.body.status).toBe("OFFERED");

    await request(app.getHttpServer())
      .patch("/donations/" + donationId + "/accept")
      .set("Authorization", "Bearer " + foundationToken).expect(200);

    await request(app.getHttpServer())
      .patch("/donations/" + donationId + "/collect")
      .set("Authorization", "Bearer " + merchantToken).expect(200);

    // Una fundación puede cancelar incluso después de aceptar, liberando stock.
    const stockBeforeOffer = (await prisma.product.findUniqueOrThrow({
      where: { id: productId }, select: { quantity: true },
    })).quantity;
    const cancellable = await request(app.getHttpServer())
      .post("/donations").set("Authorization", "Bearer " + merchantToken)
      .send({ productId, foundationId, quantity: 1 }).expect(201);
    const cancellableId = cancellable.body.id as string;
    await request(app.getHttpServer())
      .patch("/donations/" + cancellableId + "/accept")
      .set("Authorization", "Bearer " + foundationToken).expect(200);
    await request(app.getHttpServer())
      .patch("/donations/" + cancellableId + "/cancel")
      .set("Authorization", "Bearer " + foundationToken).expect(200);
    await request(app.getHttpServer())
      .patch("/donations/" + cancellableId + "/cancel")
      .set("Authorization", "Bearer " + merchantToken).expect(404);
    const stockAfterCancellation = (await prisma.product.findUniqueOrThrow({
      where: { id: productId }, select: { quantity: true },
    })).quantity;
    expect(stockAfterCancellation).toBe(stockBeforeOffer);

    await request(app.getHttpServer())
      .patch("/locations/businesses/" + businessId)
      .set("Authorization", "Bearer " + merchantToken)
      .send({ latitude: 6.2442, longitude: -75.5812, locationPublic: true }).expect(200);

    const nearby = await request(app.getHttpServer())
      .get("/locations/nearby?lat=6.2442&lng=-75.5812&radiusKm=5").expect(200);
    expect(nearby.body.some((b: { id: string }) => b.id === businessId)).toBe(true);

    const impact = await request(app.getHttpServer()).get("/analytics/impact").expect(200);
    expect(impact.body.completedReservations).toBeGreaterThanOrEqual(1);
    expect(impact.body.completedDonations).toBeGreaterThanOrEqual(1);

    const notices = await request(app.getHttpServer())
      .get("/notifications/mine")
      .set("Authorization", "Bearer " + merchantToken).expect(200);
    expect(notices.body.length).toBeGreaterThan(0);
  }, 45000);
});
