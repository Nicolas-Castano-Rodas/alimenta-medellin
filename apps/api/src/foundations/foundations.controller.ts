import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { CreateFoundationDto } from "./dto/create-foundation.dto.js";
import { FoundationsService } from "./foundations.service.js";

@Controller("foundations")
export class FoundationsController {
  constructor(private readonly foundations: FoundationsService) {}

  @Get()
  verified() { return this.foundations.verified(); }

  @Get("mine")
  @UseGuards(JwtAuthGuard)
  mine(@Req() req: Request & { user: { id: string } }) {
    return this.foundations.mine(req.user.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  register(@Req() req: Request & { user: { id: string } }, @Body() dto: CreateFoundationDto) {
    return this.foundations.register(req.user.id, dto);
  }
}
