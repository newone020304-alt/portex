import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { DataStore } from '../../database/data-store';
import { pingRedis } from '../../lib/redis';

@Controller('health')
export class HealthController {
  private store = DataStore.getInstance();

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth() {
    const mem = process.memoryUsage();
    let redisTimeout: NodeJS.Timeout | undefined;
    const redisConnected = await Promise.race([
      pingRedis().catch(() => false),
      new Promise<boolean>((resolve) => {
        redisTimeout = setTimeout(() => resolve(false), 2_000);
      }),
    ]);
    if (redisTimeout) clearTimeout(redisTimeout);
    const metrics = this.prisma.isConnected
      ? await Promise.all([
          this.prisma.booking.count({ where: { status: { in: ['SEARCHING_DRIVER', 'ASSIGNED', 'DRIVER_ARRIVING', 'PICKED_UP', 'IN_TRANSIT'] } } }),
          this.prisma.driverProfile.count(),
          this.prisma.driverProfile.count({ where: { isOnline: true } }),
        ]).then(([activeBookings, registeredDrivers, onlineDrivers]) => ({ activeBookings, registeredDrivers, onlineDrivers }))
      : {
          activeBookings: Array.from(this.store.bookings.values()).length,
          registeredDrivers: this.store.driverProfiles.length,
          onlineDrivers: this.store.driverProfiles.filter((driver) => driver.isOnline).length,
        };
    return {
      status: 'ok',
      service: 'PORTEX API Modular Monolith',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        prismaConnected: this.prisma.isConnected,
        mode: this.prisma.isConnected ? 'POSTGRESQL_CONNECTED' : 'IN_MEMORY_FALLBACK',
        applicationDataMode: this.prisma.isConnected ? 'POSTGRESQL' : 'IN_MEMORY',
      },
      redis: {
        connected: redisConnected,
        mode: redisConnected ? 'UPSTASH' : 'UNAVAILABLE',
      },
      metrics: {
        ...metrics,
      },
      system: {
        heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(mem.heapTotal / 1024 / 1024),
      },
    };
  }
}

