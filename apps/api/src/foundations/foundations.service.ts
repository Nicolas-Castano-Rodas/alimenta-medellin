import { ConflictException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { CreateFoundationDto } from "./dto/create-foundation.dto.js";

@Injectable()
export class FoundationsService {
  constructor(private readonly prisma: PrismaService) {}

  verified() {
    return this.prisma.foundation.findMany({
      where: { verified: true },
      select: { id: true, name: true, city: true, contactEmail: true },
      orderBy: { name: "asc" }, take: 100,
    });
  }

  mine(ownerId: string) {
    return this.prisma.foundation.findUnique({
      where: { ownerId },
      select: { id: true, name: true, city: true, contactEmail: true, verified: true, createdAt: true },
    });
  }

  async register(ownerId: string, dto: CreateFoundationDto) {
    const existing = await this.prisma.foundation.findUnique({
      where: { ownerId }, select: { id: true },
    });
    if (existing) throw new ConflictException("Tu cuenta ya tiene una fundación registrada.");
    try {
      return await this.prisma.foundation.create({
        data: { ownerId, name: dto.name.trim(), city: dto.city.trim(),
          contactEmail: dto.contactEmail.trim().toLowerCase(), verified: false },
        select: { id: true, name: true, city: true, verified: true, createdAt: true },
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
        throw new ConflictException("Tu cuenta ya tiene una fundación registrada.");
      }
      throw error;
    }
  }
}
