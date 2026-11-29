import {
  Controller, Get, Patch, Param, ParseUUIDPipe, Body, Query,
  Req, UseGuards, NotFoundException,
} from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { NearbyBusinessesDto, UpdateBusinessLocationDto } from "./dto/location.dto.js";

function kilometers(lat1: number, lon1: number, lat2: number, lon2: number) {
  const radians = (angle: number) => (angle * Math.PI) / 180;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

@Controller("locations")
export class LocationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("nearby")
  async nearby(@Query() query: NearbyBusinessesDto) {
    const locations = await this.prisma.business.findMany({
      where: {
        verified: true, locationPublic: true,
        latitude: { not: null }, longitude: { not: null },
      },
      select: { id: true, name: true, address: true, city: true,
        latitude: true, longitude: true },
      take: 500,
    });
    return locations
      .filter((item) => item.latitude !== null && item.longitude !== null)
      .map((item) => ({
        ...item, distanceKm: kilometers(query.lat, query.lng, item.latitude!, item.longitude!),
      }))
      .filter((item) => item.distanceKm <= query.radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 50);
  }

  @Patch("businesses/:id")
  @UseGuards(JwtAuthGuard)
  async update(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Req() request: Request & { user: { id: string } },
    @Body() dto: UpdateBusinessLocationDto,
  ) {
    const updated = await this.prisma.business.updateMany({
      where: { id, ownerId: request.user.id, verified: true },
      data: { latitude: dto.latitude, longitude: dto.longitude,
        locationPublic: dto.locationPublic },
    });
    if (!updated.count) throw new NotFoundException("Establecimiento no autorizado para ubicar.");
    return { message: dto.locationPublic
      ? "Ubicación pública actualizada." : "La ubicación se guardó de forma privada.", id };
  }
}
