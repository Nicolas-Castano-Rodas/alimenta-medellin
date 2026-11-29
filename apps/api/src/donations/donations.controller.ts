import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { CreateDonationDto } from "./dto/create-donation.dto.js";
import { DonationsService } from "./donations.service.js";
type AuthRequest = Request & { user: { id: string; role: string } };
@Controller("donations")
@UseGuards(JwtAuthGuard)
export class DonationsController {
  constructor(private readonly service: DonationsService) {}
  @Post() offer(@Req() req: AuthRequest, @Body() dto: CreateDonationDto) {
    return this.service.offer(req.user.id, dto);
  }
  @Get("mine") mine(@Req() req: AuthRequest) { return this.service.mine(req.user.id); }
  @Patch(":id/accept")
  accept(@Req() req: AuthRequest, @Param("id", new ParseUUIDPipe({ version: "4" })) id: string) {
    return this.service.accept(id, req.user.id);
  }
  @Patch(":id/collect")
  collect(@Req() req: AuthRequest, @Param("id", new ParseUUIDPipe({ version: "4" })) id: string) {
    return this.service.collect(id, req.user.id);
  }
  @Patch(":id/cancel")
  cancel(@Req() req: AuthRequest, @Param("id", new ParseUUIDPipe({ version: "4" })) id: string) {
    return this.service.cancel(id, req.user.id);
  }
}
