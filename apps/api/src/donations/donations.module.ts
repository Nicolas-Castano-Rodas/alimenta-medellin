import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { DonationsController } from "./donations.controller.js";
import { DonationsService } from "./donations.service.js";
@Module({ imports: [AuthModule], controllers: [DonationsController], providers: [DonationsService] })
export class DonationsModule {}
