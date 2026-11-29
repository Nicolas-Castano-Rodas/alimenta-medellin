import {
  BadRequestException, ConflictException, Injectable, Logger, NotFoundException,
  OnModuleDestroy, OnModuleInit,
} from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { FoodDateType, PublicationStatus, ReservationStatus } from "../generated/prisma/enums.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { CreateReservationDto } from "./dto/create-reservation.dto.js";

@Injectable()
export class ReservationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReservationsService.name);
  private expirationTimer?: ReturnType<typeof setInterval>;
  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    // Al iniciar, y una vez por minuto, liberamos reservas vencidas.
    // La transición condicional evita doble reintegro incluso con varias réplicas.
    const release = () => {
      void this.releaseExpiredReservations().catch((error: unknown) => {
        this.logger.error("No fue posible liberar las reservas vencidas.", error);
      });
    };
    release();
    this.expirationTimer = setInterval(release, 60_000);
    this.expirationTimer.unref();
  }

  onModuleDestroy() {
    if (this.expirationTimer) clearInterval(this.expirationTimer);
  }

  private holdMinutes() {
    const configured = Number(process.env.RESERVATION_HOLD_MINUTES ?? "120");
    if (!Number.isInteger(configured) || configured < 15 || configured > 1440) {
      throw new Error("RESERVATION_HOLD_MINUTES debe estar entre 15 y 1440.");
    }
    return configured;
  }

  /**
   * Expira reservas pendientes y devuelve existencias exactamente una vez.
   * El temporizador se ejecuta mientras el proceso NestJS permanece activo.
   */
  async releaseExpiredReservations(batchSize = 100) {
    const due = await this.prisma.reservation.findMany({
      where: { status: ReservationStatus.RESERVED, expiresAt: { lte: new Date() } },
      select: { id: true },
      orderBy: { expiresAt: "asc" },
      take: Math.min(Math.max(batchSize, 1), 100),
    });
    let released = 0;
    for (const { id } of due) {
      try {
        const didRelease = await this.prisma.$transaction(async (tx) => {
          const reservation = await tx.reservation.findFirst({
            where: {
              id, status: ReservationStatus.RESERVED, expiresAt: { lte: new Date() },
            },
            select: {
              id: true, productId: true, consumerId: true, quantity: true,
              product: { select: { name: true, business: { select: { ownerId: true } } } },
            },
          });
          if (!reservation) return false;
          const changed = await tx.reservation.updateMany({
            where: {
              id, status: ReservationStatus.RESERVED, expiresAt: { lte: new Date() },
            },
            data: { status: ReservationStatus.EXPIRED },
          });
          if (changed.count !== 1) return false;
          await tx.product.update({
            where: { id: reservation.productId },
            data: { quantity: { increment: reservation.quantity } },
          });
          await tx.notification.create({
            data: {
              userId: reservation.consumerId, title: "Reserva vencida",
              body: "Tu reserva de " + reservation.product.name +
                " venció sin recogida. Las unidades volvieron al inventario.",
            },
          });
          await tx.notification.create({
            data: {
              userId: reservation.product.business.ownerId,
              title: "Inventario liberado",
              body: "Una reserva de " + reservation.product.name + " venció.",
            },
          });
          return true;
        });
        if (didRelease) released++;
      } catch (error) {
        this.logger.error("No fue posible expirar una reserva.", error);
      }
    }
    return released;
  }

  private pickupCode(reservationId: string, consumerId: string): string {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error("JWT_SECRET no configurado.");
    return createHmac("sha256", secret)
      .update("alimenta-pickup-v1:" + reservationId + ":" + consumerId)
      .digest("hex").slice(0, 12).toUpperCase();
  }

  async reserve(consumerId: string, dto: CreateReservationDto) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.holdMinutes() * 60_000);
    const reservation = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: {
          id: dto.productId, active: true, reviewStatus: PublicationStatus.APPROVED,
          quantity: { gte: dto.quantity },
          business: { verified: true, ownerId: { not: consumerId } },
          OR: [
            { dateType: FoodDateType.NOT_APPLICABLE, expirationDate: null },
            { dateType: { in: [FoodDateType.EXPIRATION, FoodDateType.BEST_BEFORE] },
              expirationDate: { gt: now } },
          ],
        },
        select: { id: true, name: true, price: true, updatedAt: true,
          business: { select: { ownerId: true } } },
      });
      if (!product) throw new ConflictException("Producto no disponible para reservar.");
      const updated = await tx.product.updateMany({
        where: {
          id: product.id, active: true, reviewStatus: PublicationStatus.APPROVED,
          updatedAt: product.updatedAt, price: product.price,
          quantity: { gte: dto.quantity },
          business: { verified: true, ownerId: { not: consumerId } },
          OR: [
            { dateType: FoodDateType.NOT_APPLICABLE, expirationDate: null },
            { dateType: { in: [FoodDateType.EXPIRATION, FoodDateType.BEST_BEFORE] },
              expirationDate: { gt: now } },
          ],
        },
        data: { quantity: { decrement: dto.quantity } },
      });
      if (updated.count !== 1) throw new ConflictException("Sin existencias disponibles. Intenta nuevamente.");
      const result = await tx.reservation.create({
        data: {
          productId: product.id, consumerId, quantity: dto.quantity,
          unitPrice: product.price, totalPrice: product.price.mul(dto.quantity),
          expiresAt,
        },
        select: { id: true, productId: true, quantity: true, unitPrice: true,
          totalPrice: true, status: true, createdAt: true, expiresAt: true },
      });
      await tx.notification.create({
        data: { userId: product.business.ownerId, title: "Nueva reserva",
          body: "Se reservó " + dto.quantity + " de " + product.name + "." },
      });
      return result;
    });
    return { ...reservation, pickupCode: this.pickupCode(reservation.id, consumerId) };
  }

  async mine(consumerId: string) {
    const reservations = await this.prisma.reservation.findMany({
      where: { consumerId },
      select: {
        id: true, quantity: true, unitPrice: true, totalPrice: true,
        status: true, createdAt: true, updatedAt: true, collectedAt: true, expiresAt: true,
        product: { select: { id: true, name: true, unit: true,
          business: { select: { name: true, address: true, city: true } } } },
      },
      orderBy: { createdAt: "desc" }, take: 100,
    });
    return reservations.map((r) => ({
      ...r, pickupCode: r.status === ReservationStatus.RESERVED && r.expiresAt > new Date()
        ? this.pickupCode(r.id, consumerId) : null,
    }));
  }

  businessReservations(ownerId: string) {
    return this.prisma.reservation.findMany({
      where: { product: { business: { ownerId } } },
      select: {
        id: true, quantity: true, totalPrice: true, status: true,
        createdAt: true, collectedAt: true, expiresAt: true,
        consumer: { select: { id: true, name: true } },
        product: { select: { id: true, name: true,
          business: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: "desc" }, take: 100,
    });
  }

  async cancel(id: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findFirst({
        where: { id, status: ReservationStatus.RESERVED,
          OR: [{ consumerId: actorId }, { product: { business: { ownerId: actorId } } }] },
        select: {
          id: true, productId: true, quantity: true, consumerId: true,
          product: { select: { name: true, business: { select: { ownerId: true } } } },
        },
      });
      if (!reservation) throw new NotFoundException("Reserva no disponible para cancelación.");
      const changed = await tx.reservation.updateMany({
        where: { id, status: ReservationStatus.RESERVED },
        data: { status: ReservationStatus.CANCELLED },
      });
      if (changed.count !== 1) throw new ConflictException("La reserva ya fue procesada.");
      await tx.product.update({
        where: { id: reservation.productId },
        data: { quantity: { increment: reservation.quantity } },
      });
      await tx.notification.create({
        data: { userId: actorId === reservation.consumerId
          ? reservation.product.business.ownerId : reservation.consumerId,
          title: "Reserva cancelada", body: "La reserva de " + reservation.product.name + " fue cancelada." },
      });
      return { id, status: ReservationStatus.CANCELLED };
    });
  }

  async collect(id: string, ownerId: string, rawCode: unknown) {
    if (typeof rawCode !== "string" || !/^[A-F0-9]{12}$/i.test(rawCode)) {
      throw new BadRequestException("Código de recogida inválido.");
    }
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findFirst({
        where: { id, status: ReservationStatus.RESERVED,
          expiresAt: { gt: new Date() },
          product: { business: { ownerId, verified: true } } },
        select: { id: true, consumerId: true, product: { select: { name: true } } },
      });
      if (!reservation) throw new NotFoundException("Reserva no autorizada.");
      const expected = Buffer.from(this.pickupCode(id, reservation.consumerId), "utf8");
      const provided = Buffer.from(rawCode.toUpperCase(), "utf8");
      if (!timingSafeEqual(expected, provided)) {
        throw new BadRequestException("Código de recogida incorrecto.");
      }
      const updated = await tx.reservation.updateMany({
        where: { id, status: ReservationStatus.RESERVED, expiresAt: { gt: new Date() } },
        data: { status: ReservationStatus.COLLECTED, collectedAt: new Date() },
      });
      if (updated.count !== 1) throw new ConflictException("La reserva ya fue procesada.");
      await tx.notification.create({
        data: { userId: reservation.consumerId, title: "Recogida confirmada",
          body: "Se confirmó la entrega de " + reservation.product.name + "." },
      });
      return { id, status: ReservationStatus.COLLECTED };
    });
  }
}
