import {
  Controller, Get, Param, ParseUUIDPipe, Patch, Req, UseGuards, NotFoundException,
} from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PrismaService } from "../prisma/prisma.service.js";

@Controller("notifications")
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("mine")
  mine(@Req() request: Request & { user: { id: string } }) {
    return this.prisma.notification.findMany({
      where: { userId: request.user.id },
      select: { id: true, title: true, body: true, read: true, createdAt: true },
      orderBy: { createdAt: "desc" }, take: 100,
    });
  }

  @Patch(":id/read")
  async markRead(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() request: Request & { user: { id: string } },
  ) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId: request.user.id },
      data: { read: true },
    });
    if (!result.count) throw new NotFoundException("Notificación no encontrada.");
    return { id, read: true };
  }
}
