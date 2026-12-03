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
    const redisConnected = await pingRedis().catch(() => false);
    return {
      status: 'ok',
      service: 'PORTEX API Modular Monolith',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        prismaConnected: this.prisma.isConnected,
        mode: this.prisma.isConnected ? 'POSTGRESQL_CONNECTED' : 'IN_MEMORY_FALLBACK',
        applicationDataMode: 'IN_MEMORY',
      },
      redis: {
        connected: redisConnected,
        mode: redisConnected ? 'UPSTASH' : 'UNAVAILABLE',
      },
      metrics: {
        activeBookings: Array.from(this.store.bookings.values()).length,
        registeredDrivers: this.store.driverProfiles.length,
        onlineDrivers: this.store.driverProfiles.filter((d) => d.isOnline).length,
      },
      system: {
        heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(mem.heapTotal / 1024 / 1024),
      },
    };
  }
}

