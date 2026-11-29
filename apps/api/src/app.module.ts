
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { AuthModule } from "./auth/auth.module.js";
import { BusinessesModule } from "./businesses/businesses.module.js";
import { HealthController } from "./health/health.controller.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { ProductsModule } from "./products/products.module.js";
import { ReservationsModule } from "./reservations/reservations.module.js";
import { FoundationsModule } from "./foundations/foundations.module.js";
import { DonationsModule } from "./donations/donations.module.js";
import { LocationsModule } from "./locations/locations.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { AnalyticsModule } from "./analytics/analytics.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    PrismaModule,
    BusinessesModule,
    AuthModule,
    ProductsModule,
    ReservationsModule,
    FoundationsModule,
    DonationsModule,
    LocationsModule,
    NotificationsModule,
    AnalyticsModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
