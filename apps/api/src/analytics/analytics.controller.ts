import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PrismaService } from "../prisma/prisma.service.js";

@Controller("analytics")
export class AnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("impact")
  async impact() {
    const [verifiedBusinesses, publishedProducts, verifiedFoundations, completedReservations, completedDonations] =
      await Promise.all([
        this.prisma.business.count({ where: { verified: true } }),
        this.prisma.product.count({ where: { active: true, reviewStatus: "APPROVED" } }),
        this.prisma.foundation.count({ where: { verified: true } }),
        this.prisma.reservation.count({ where: { status: "COLLECTED" } }),
        this.prisma.donation.count({ where: { status: "COLLECTED" } }),
      ]);
    return {
      verifiedBusinesses, publishedProducts, verifiedFoundations,
      completedReservations, completedDonations,
      note: "Son eventos registrados en la plataforma, no una estimación de CO2 ni comidas salvadas.",
    };
  }

  @Get("business")
  @UseGuards(JwtAuthGuard)
  async business(@Req() request: Request & { user: { id: string } }) {
    const ownerId = request.user.id;
    const [products, publishedProducts, reservations, collected, donations, delivered] =
      await Promise.all([
        this.prisma.product.count({ where: { business: { ownerId } } }),
        this.prisma.product.count({ where: { business: { ownerId }, active: true } }),
        this.prisma.reservation.count({ where: { product: { business: { ownerId } } } }),
        this.prisma.reservation.aggregate({
          where: { status: "COLLECTED", product: { business: { ownerId } } },
          _sum: { totalPrice: true, quantity: true }, _count: true,
        }),
        this.prisma.donation.count({ where: { product: { business: { ownerId } } } }),
        this.prisma.donation.aggregate({
          where: { status: "COLLECTED", product: { business: { ownerId } } },
          _sum: { quantity: true }, _count: true,
        }),
      ]);
    return {
      products, publishedProducts, reservations, collectedReservations: collected._count,
      collectedUnits: collected._sum.quantity ?? 0,
      collectedValueCOP: collected._sum.totalPrice?.toString() ?? "0",
      donations, deliveredDonations: delivered._count,
      donatedUnits: delivered._sum.quantity ?? 0,
    };
  }
}
