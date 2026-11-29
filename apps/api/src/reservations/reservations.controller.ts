import {
  Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { CreateReservationDto } from "./dto/create-reservation.dto.js";
import { ReservationsService } from "./reservations.service.js";

type AuthRequest = Request & { user: { id: string; role: string } };

@Controller("reservations")
@UseGuards(JwtAuthGuard)
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateReservationDto) {
    return this.reservations.reserve(req.user.id, dto);
  }

  @Get("mine")
  mine(@Req() req: AuthRequest) {
    return this.reservations.mine(req.user.id);
  }

  @Get("business")
  business(@Req() req: AuthRequest) {
    return this.reservations.businessReservations(req.user.id);
  }

  @Patch(":id/cancel")
  cancel(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() req: AuthRequest,
  ) {
    return this.reservations.cancel(id, req.user.id);
  }

  @Patch(":id/collect")
  collect(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() req: AuthRequest,
    @Body() body: { code?: string },
  ) {
    return this.reservations.collect(id, req.user.id, body?.code);
  }
}
