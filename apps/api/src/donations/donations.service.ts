import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { FoodDateType, DonationStatus, PublicationStatus } from "../generated/prisma/enums.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { CreateDonationDto } from "./dto/create-donation.dto.js";

@Injectable()
export class DonationsService {
  constructor(private readonly prisma: PrismaService) {}

  async offer(ownerId: string, dto: CreateDonationDto) {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const foundation = await tx.foundation.findFirst({
        where: { id: dto.foundationId, verified: true, ownerId: { not: ownerId } },
        select: { id: true, ownerId: true },
      });
      if (!foundation) throw new NotFoundException("Fundación verificada no encontrada.");
      const product = await tx.product.findFirst({
        where: {
          id: dto.productId, active: true, reviewStatus: PublicationStatus.APPROVED,
          storageCondition: { not: null }, quantity: { gte: dto.quantity },
          business: { verified: true, ownerId },
          OR: [
            { dateType: FoodDateType.NOT_APPLICABLE, expirationDate: null },
            { dateType: { in: [FoodDateType.EXPIRATION, FoodDateType.BEST_BEFORE] },
              expirationDate: { gt: now } },
          ],
        },
        select: { id: true, name: true, updatedAt: true },
      });
      if (!product) throw new ConflictException("Producto no disponible para donación.");
      const updated = await tx.product.updateMany({
        where: {
          id: product.id, updatedAt: product.updatedAt, active: true,
          reviewStatus: PublicationStatus.APPROVED, quantity: { gte: dto.quantity },
        },
        data: { quantity: { decrement: dto.quantity } },
      });
      if (updated.count !== 1) throw new ConflictException("El inventario cambió. Intenta nuevamente.");
      const donation = await tx.donation.create({
        data: { productId: product.id, foundationId: foundation.id, quantity: dto.quantity },
        select: { id: true, status: true, quantity: true, createdAt: true },
      });
      await tx.notification.create({
        data: { userId: foundation.ownerId, title: "Nueva donación ofrecida",
          body: "Un establecimiento ofreció " + dto.quantity + " de " + product.name + "." },
      });
      return donation;
    });
  }

  mine(userId: string) {
    return this.prisma.donation.findMany({
      where: { OR: [
        { product: { business: { ownerId: userId } } },
        { foundation: { ownerId: userId } },
      ] },
      select: {
        id: true, status: true, quantity: true, createdAt: true, collectedAt: true,
        foundation: { select: { id: true, name: true } },
        product: { select: { id: true, name: true, unit: true,
          business: { select: { id: true, name: true, ownerId: true } } } },
      },
      orderBy: { createdAt: "desc" }, take: 100,
    });
  }

  async accept(id: string, ownerId: string) {
    return this.prisma.$transaction(async (tx) => {
      const donation = await tx.donation.findFirst({
        where: { id, status: DonationStatus.OFFERED, foundation: { ownerId, verified: true } },
        select: { id: true, product: { select: { business: { select: { ownerId: true } } } } },
      });
      if (!donation) throw new NotFoundException("Oferta de donación no autorizada.");
      const changed = await tx.donation.updateMany({
        where: { id, status: DonationStatus.OFFERED },
        data: { status: DonationStatus.ACCEPTED },
      });
      if (changed.count !== 1) throw new ConflictException("La donación ya cambió de estado.");
      await tx.notification.create({
        data: { userId: donation.product.business.ownerId, title: "Donación aceptada",
          body: "La fundación aceptó tu oferta de donación." },
      });
      return { id, status: DonationStatus.ACCEPTED };
    });
  }

  async collect(id: string, ownerId: string) {
    return this.prisma.$transaction(async (tx) => {
      const donation = await tx.donation.findFirst({
        where: { id, status: DonationStatus.ACCEPTED, product: { business: { ownerId } } },
        select: { id: true, foundation: { select: { ownerId: true } } },
      });
      if (!donation) throw new NotFoundException("Donación no autorizada o no aceptada.");
      const changed = await tx.donation.updateMany({
        where: { id, status: DonationStatus.ACCEPTED },
        data: { status: DonationStatus.COLLECTED, collectedAt: new Date() },
      });
      if (changed.count !== 1) throw new ConflictException("La donación ya fue procesada.");
      await tx.notification.create({
        data: { userId: donation.foundation.ownerId, title: "Donación entregada",
          body: "El establecimiento registró la entrega de la donación." },
      });
      return { id, status: DonationStatus.COLLECTED };
    });
  }

  async cancel(id: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const donation = await tx.donation.findFirst({
        where: { id, status: { in: [DonationStatus.OFFERED, DonationStatus.ACCEPTED] },
          OR: [{ foundation: { ownerId: userId } }, { product: { business: { ownerId: userId } } }] },
        select: { id: true, productId: true, quantity: true, foundation: { select: { ownerId: true } },
          product: { select: { business: { select: { ownerId: true } } } } },
      });
      if (!donation) throw new NotFoundException("Donación no disponible para cancelar.");
      const changed = await tx.donation.updateMany({
        where: { id, status: { in: [DonationStatus.OFFERED, DonationStatus.ACCEPTED] } },
        data: { status: DonationStatus.CANCELLED },
      });
      if (changed.count !== 1) throw new ConflictException("La donación ya fue procesada.");
      await tx.product.update({
        where: { id: donation.productId },
        data: { quantity: { increment: donation.quantity } },
      });
      const notifyId = userId === donation.foundation.ownerId
        ? donation.product.business.ownerId : donation.foundation.ownerId;
      await tx.notification.create({
        data: { userId: notifyId, title: "Donación cancelada", body: "La oferta de donación fue cancelada." },
      });
      return { id, status: DonationStatus.CANCELLED };
    });
  }
}
