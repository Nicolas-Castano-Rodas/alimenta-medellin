
import {
  Controller,
  Body,
  BadRequestException,
  ConflictException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";

import { FoodDateType, PublicationStatus, UserRole } from "../generated/prisma/enums.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { Roles } from "./decorators/roles.decorator.js";
import { JwtAuthGuard } from "./jwt-auth.guard.js";
import { RolesGuard } from "./roles.guard.js";

@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("check")
  @Roles(UserRole.ADMIN)
  check() {
    return {
      status: "ok",
      message: "Acceso administrativo autorizado.",
    };
  }

  @Get("businesses/pending")
  @Roles(UserRole.ADMIN)
  async findPendingBusinesses() {
    return this.prisma.business.findMany({
      where: {
        verified: false,
      },
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        verified: true,
        createdAt: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
      take: 50,
    });
  }

  @Patch("businesses/:id/verify")
  @Roles(UserRole.ADMIN)
  async verifyBusiness(
    @Param("id", new ParseUUIDPipe({ version: "4" }))
    businessId: string,
    @Req() request: Request & {
      user: { id: string; role: string };
    },
  ) {
    const result = await this.prisma.business.updateMany({
      where: {
        id: businessId,
        verified: false,
        ownerId: {
          not: request.user.id,
        },
      },
      data: {
        verified: true,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException(
        "Solicitud pendiente no encontrada o no disponible para aprobación.",
      );
    }

    const business = await this.prisma.business.findUnique({
      where: {
        id: businessId,
      },
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        verified: true,
        updatedAt: true,
      },
    });

    return {
      message: "Establecimiento aprobado correctamente.",
      business,
    };
  }

  @Get("products/pending")
  @Roles(UserRole.ADMIN)
  findPendingProducts() {
    return this.prisma.product.findMany({
      where: { active: false, reviewStatus: PublicationStatus.PENDING, business: { verified: true } },
      select: {
        id: true, name: true, description: true, category: true,
        price: true, originalPrice: true, quantity: true, unit: true,
        imagePath: true, active: true, dateType: true, expirationDate: true,
        storageCondition: true, batchNumber: true, safetyNotes: true,
        createdAt: true, updatedAt: true, reviewStatus: true,
        business: { select: { id: true, name: true, city: true, verified: true,
          owner: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
  }

  @Patch("products/:id/approve")
  @Roles(UserRole.ADMIN)
  async approveProduct(
    @Param("id", new ParseUUIDPipe({ version: "4" })) productId: string,
    @Req() request: Request & { user: { id: string; role: string } },
  ) {
    const now = new Date();
    const existing = await this.prisma.product.findFirst({
      where: {
        id: productId, active: false, reviewStatus: PublicationStatus.PENDING,
        business: { verified: true, ownerId: { not: request.user.id } },
      },
      select: {
        id: true, price: true, originalPrice: true, quantity: true,
        dateType: true, expirationDate: true, storageCondition: true,
        updatedAt: true, business: { select: { ownerId: true } },
      },
    });
    if (!existing) throw new NotFoundException("Producto pendiente no encontrado o no autorizado.");
    const hasValidDate =
      (existing.dateType === FoodDateType.NOT_APPLICABLE && existing.expirationDate === null) ||
      ((existing.dateType === FoodDateType.EXPIRATION || existing.dateType === FoodDateType.BEST_BEFORE) &&
        existing.expirationDate !== null && existing.expirationDate > now);
    if (
      existing.quantity <= 0 || !existing.storageCondition || !hasValidDate ||
      existing.price.lessThanOrEqualTo(0) ||
      existing.originalPrice.lessThanOrEqualTo(0) ||
      existing.price.greaterThan(existing.originalPrice)
    ) {
      throw new BadRequestException("El producto no cumple los requisitos de publicación.");
    }
    const product = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.updateMany({
        where: {
          id: productId, active: false, reviewStatus: PublicationStatus.PENDING,
          updatedAt: existing.updatedAt, quantity: existing.quantity,
          price: existing.price, originalPrice: existing.originalPrice,
          dateType: existing.dateType, expirationDate: existing.expirationDate,
          storageCondition: existing.storageCondition,
          business: { verified: true, ownerId: { not: request.user.id } },
        },
        data: { active: true, reviewStatus: PublicationStatus.APPROVED, publishedAt: now },
      });
      if (updated.count !== 1) {
        throw new ConflictException("El producto cambió durante la revisión. Actualiza la lista.");
      }
      await tx.productReview.create({
        data: { productId, reviewerId: request.user.id, status: PublicationStatus.APPROVED },
      });
      await tx.notification.create({
        data: { userId: existing.business.ownerId, title: "Producto aprobado",
          body: "Tu producto fue aprobado y puede aparecer en el catálogo." },
      });
      return tx.product.findUniqueOrThrow({
        where: { id: productId },
        select: { id: true, name: true, active: true, reviewStatus: true, updatedAt: true },
      });
    });
    return { message: "Producto aprobado correctamente.", product };
  }

  @Patch("products/:id/reject")
  @Roles(UserRole.ADMIN)
  async rejectProduct(
    @Param("id", new ParseUUIDPipe({ version: "4" })) productId: string,
    @Body() body: { reason?: string },
    @Req() request: Request & { user: { id: string; role: string } },
  ) {
    if (typeof body?.reason !== "string" || body.reason.trim().length < 5 || body.reason.length > 1000) {
      throw new BadRequestException("Se requiere un motivo de 5 a 1000 caracteres.");
    }
    return this.reviewAsRejected(productId, request.user.id, body.reason.trim(), false);
  }

  @Patch("products/:id/withdraw")
  @Roles(UserRole.ADMIN)
  async withdrawProduct(
    @Param("id", new ParseUUIDPipe({ version: "4" })) productId: string,
    @Body() body: { reason?: string },
    @Req() request: Request & { user: { id: string; role: string } },
  ) {
    if (typeof body?.reason !== "string" || body.reason.trim().length < 5 || body.reason.length > 1000) {
      throw new BadRequestException("Se requiere un motivo de 5 a 1000 caracteres.");
    }
    return this.reviewAsRejected(productId, request.user.id, body.reason.trim(), true);
  }

  private async reviewAsRejected(productId: string, reviewerId: string, reason: string, withdraw: boolean) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: {
          id: productId, active: withdraw, reviewStatus: withdraw ? PublicationStatus.APPROVED : PublicationStatus.PENDING,
          business: { ownerId: { not: reviewerId } },
        },
        select: { id: true, updatedAt: true, business: { select: { ownerId: true } } },
      });
      if (!product) throw new NotFoundException("Producto no disponible para esta decisión.");
      const result = await tx.product.updateMany({
        where: {
          id: productId, updatedAt: product.updatedAt, active: withdraw,
          reviewStatus: withdraw ? PublicationStatus.APPROVED : PublicationStatus.PENDING,
        },
        data: { active: false, reviewStatus: PublicationStatus.REJECTED },
      });
      if (result.count !== 1) throw new ConflictException("El producto fue modificado durante la revisión.");
      await tx.productReview.create({
        data: { productId, reviewerId, status: PublicationStatus.REJECTED, reason },
      });
      await tx.notification.create({
        data: { userId: product.business.ownerId, title: withdraw ? "Producto retirado" : "Producto no aprobado", body: reason },
      });
      return { message: withdraw ? "Producto retirado." : "Producto rechazado.", productId, reviewStatus: "REJECTED" };
    });
  }

  @Get("foundations/pending")
  @Roles(UserRole.ADMIN)
  findPendingFoundations() {
    return this.prisma.foundation.findMany({
      where: { verified: false },
      select: { id: true, name: true, city: true, contactEmail: true,
        createdAt: true, owner: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
  }

  @Patch("foundations/:id/verify")
  @Roles(UserRole.ADMIN)
  async verifyFoundation(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() request: Request & { user: { id: string; role: string } },
  ) {
    const result = await this.prisma.foundation.updateMany({
      where: { id, verified: false, ownerId: { not: request.user.id } },
      data: { verified: true },
    });
    if (!result.count) throw new NotFoundException("Fundación no encontrada o no autorizada.");
    return { message: "Fundación verificada.", id };
  }

  @Get("impact")
  @Roles(UserRole.ADMIN)
  async impact() {
    const [businesses, products, foundations, reservations, collectedReservations, donations, collectedDonations] =
      await Promise.all([
        this.prisma.business.count({ where: { verified: true } }),
        this.prisma.product.count({ where: { active: true } }),
        this.prisma.foundation.count({ where: { verified: true } }),
        this.prisma.reservation.count(),
        this.prisma.reservation.count({ where: { status: "COLLECTED" } }),
        this.prisma.donation.count(),
        this.prisma.donation.count({ where: { status: "COLLECTED" } }),
      ]);
    return { businesses, products, foundations, reservations, collectedReservations, donations, collectedDonations };
  }


  @Get("products/approved")
  @Roles(UserRole.ADMIN)
  findApprovedProducts() {
    return this.prisma.product.findMany({
      where: { active: true, reviewStatus: PublicationStatus.APPROVED },
      select: { id: true, name: true, price: true, quantity: true,
        publishedAt: true, business: { select: { name: true } } },
      orderBy: { updatedAt: "desc" }, take: 100,
    });
  }

  @Get("reviews")
  @Roles(UserRole.ADMIN)
  findReviewHistory() {
    return this.prisma.productReview.findMany({
      select: { id: true, status: true, reason: true, createdAt: true,
        product: { select: { id: true, name: true } },
        reviewer: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" }, take: 100,
    });
  }

}
