import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { FoundationsController } from "./foundations.controller.js";
import { FoundationsService } from "./foundations.service.js";
@Module({ imports: [AuthModule], controllers: [FoundationsController], providers: [FoundationsService] })
export class FoundationsModule {}
