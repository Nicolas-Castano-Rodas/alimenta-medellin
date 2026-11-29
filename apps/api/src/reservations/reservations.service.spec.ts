import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
import { ReservationsService } from "./reservations.service.js";
import { PrismaService } from "../prisma/prisma.service.js";

describe("ReservationsService", () => {
  const productFindFirst = vi.fn();
  const productUpdateMany = vi.fn();
  const reservationCreate = vi.fn();
  const reservationFindFirst = vi.fn();
  const expiredFindMany = vi.fn();
  const reservationUpdateMany = vi.fn();
  const productUpdate = vi.fn();
  const notificationCreate = vi.fn();
  const tx = {
    product: { findFirst: productFindFirst, updateMany: productUpdateMany, update: productUpdate },
    reservation: { create: reservationCreate, findFirst: reservationFindFirst, updateMany: reservationUpdateMany },
    notification: { create: notificationCreate },
  };
  const prisma = {
    reservation: { findMany: expiredFindMany },
    $transaction: vi.fn(async (callback: (arg: typeof tx) => Promise<unknown>) => callback(tx)),
  } as unknown as PrismaService;
  const service = new ReservationsService(prisma);
  const productId = "6434ac09-df83-418a-828f-56eceba2ee75";
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = "a-development-test-secret-that-is-long-enough-12345";
  });

  it("reserva cantidades atómicamente y emite código de recogida", async () => {
    productFindFirst.mockResolvedValue({
      id: productId, name: "Pan", price: new Prisma.Decimal("2500"),
      updatedAt: new Date("2026-11-12T01:00:00Z"), business: { ownerId: "owner" },
    });
    productUpdateMany.mockResolvedValue({ count: 1 });
    reservationCreate.mockResolvedValue({
      id: "5e6f8314-94ca-42fb-91da-149be2c544a1",
      productId, quantity: 2, totalPrice: new Prisma.Decimal("5000"),
      status: "RESERVED",
    });
    notificationCreate.mockResolvedValue({ id: "notice" });
    const result = await service.reserve("consumer", { productId, quantity: 2 });
    expect(result.pickupCode).toMatch(/^[A-F0-9]{12}$/);
    expect(productUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { quantity: { decrement: 2 } } }),
    );
    expect(reservationCreate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({
        quantity: 2, unitPrice: new Prisma.Decimal("2500"),
        totalPrice: new Prisma.Decimal("5000"),
        expiresAt: expect.any(Date),
      }) }),
    );
  });

  it("impide sobreventa cuando la actualización de stock no encuentra existencias", async () => {
    productFindFirst.mockResolvedValue({
      id: productId, name: "Pan", price: new Prisma.Decimal("2500"),
      updatedAt: new Date("2026-11-12T01:00:00Z"), business: { ownerId: "owner" },
    });
    productUpdateMany.mockResolvedValue({ count: 0 });
    await expect(service.reserve("consumer", { productId, quantity: 2 }))
      .rejects.toThrow(ConflictException);
    expect(reservationCreate).not.toHaveBeenCalled();
  });

  it("no cancela reservas ya procesadas", async () => {
    reservationFindFirst.mockResolvedValue(null);
    await expect(service.cancel("reservation", "actor")).rejects.toThrow(NotFoundException);
    expect(productUpdate).not.toHaveBeenCalled();
  });

  it("libera stock exactamente una vez en una cancelación aceptada", async () => {
    reservationFindFirst.mockResolvedValue({
      id: "reservation", productId, quantity: 3, consumerId: "consumer",
      product: { name: "Pan", business: { ownerId: "owner" } },
    });
    reservationUpdateMany.mockResolvedValue({ count: 1 });
    notificationCreate.mockResolvedValue({ id: "notice" });
    productUpdate.mockResolvedValue({ id: productId });
    expect(await service.cancel("reservation", "consumer"))
      .toMatchObject({ status: "CANCELLED" });
    expect(productUpdate).toHaveBeenCalledWith({
      where: { id: productId }, data: { quantity: { increment: 3 } },
    });
  });

  it("devuelve el inventario una sola vez cuando una reserva vence", async () => {
    expiredFindMany.mockResolvedValue([{ id: "expired-id" }]);
    reservationFindFirst.mockResolvedValue({
      id: "expired-id", productId, consumerId: "consumer", quantity: 2,
      product: { name: "Pan", business: { ownerId: "owner" } },
    });
    reservationUpdateMany.mockResolvedValue({ count: 1 });
    productUpdate.mockResolvedValue({ id: productId });
    notificationCreate.mockResolvedValue({ id: "notice" });

    expect(await service.releaseExpiredReservations()).toBe(1);

    expect(reservationUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: "expired-id", status: "RESERVED",
          expiresAt: { lte: expect.any(Date) },
        }),
        data: { status: "EXPIRED" },
      }),
    );
    expect(productUpdate).toHaveBeenCalledTimes(1);
    expect(productUpdate).toHaveBeenCalledWith({
      where: { id: productId },
      data: { quantity: { increment: 2 } },
    });
  });

  it("no repone stock si otro proceso ya expiró la reserva", async () => {
    expiredFindMany.mockResolvedValue([{ id: "already-expired" }]);
    reservationFindFirst.mockResolvedValue({
      id: "already-expired", productId, consumerId: "consumer", quantity: 2,
      product: { name: "Pan", business: { ownerId: "owner" } },
    });
    reservationUpdateMany.mockResolvedValue({ count: 0 });

    expect(await service.releaseExpiredReservations()).toBe(0);
    expect(productUpdate).not.toHaveBeenCalled();
    expect(notificationCreate).not.toHaveBeenCalled();
  });
});
