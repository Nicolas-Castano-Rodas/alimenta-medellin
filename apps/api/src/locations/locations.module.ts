import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { LocationsController } from "./locations.controller.js";
@Module({ imports: [AuthModule], controllers: [LocationsController] })
export class LocationsModule {}
