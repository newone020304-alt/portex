import { Module } from '@nestjs/common';
import { PrismaService } from './database/prisma.service';
import { LocationsService } from './modules/locations/locations.service';
import { PricingService } from './modules/pricing/pricing.service';
import { PricingController } from './modules/pricing/pricing.controller';
import { TrackingGateway } from './modules/tracking/tracking.gateway';
import { DispatchService } from './modules/dispatch/dispatch.service';
import { SettlementsService } from './modules/settlements/settlements.service';
import { BookingsService } from './modules/bookings/bookings.service';
import { BookingsController } from './modules/bookings/bookings.controller';
import { DriversService } from './modules/drivers/drivers.service';
import { DriversController } from './modules/drivers/drivers.controller';
import { AuthService } from './modules/auth/auth.service';
import { AuthController } from './modules/auth/auth.controller';
import { AdminService } from './modules/admin/admin.service';
import { AdminController } from './modules/admin/admin.controller';
import { PaymentsService } from './modules/payments/payments.service';
import { PaymentsController } from './modules/payments/payments.controller';
import { HealthController } from './modules/health/health.controller';
import { DriverJwtGuard } from './modules/drivers/driver-jwt.guard';
import { AdminKeyGuard } from './modules/admin/admin-key.guard';

@Module({
  imports: [],
  controllers: [
    HealthController,
    PricingController,
    BookingsController,
    DriversController,
    AuthController,
    AdminController,
    PaymentsController,
  ],
  providers: [
    PrismaService,
    LocationsService,
    PricingService,
    TrackingGateway,
    DispatchService,
    SettlementsService,
    BookingsService,
    DriversService,
    AuthService,
    AdminService,
    PaymentsService,
    DriverJwtGuard,
    AdminKeyGuard,
  ],
})
export class AppModule {}
