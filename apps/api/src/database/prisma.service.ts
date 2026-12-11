import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly hasDatabaseUrl: boolean;
  private readonly requireDatabase: boolean;
  public isConnected = false;

  constructor() {
    const connectionString = process.env.DATABASE_URL?.trim();
    super({
      adapter: new PrismaPg({
        connectionString: connectionString || 'postgresql://localhost:5432/portex',
      }),
      log: ['warn', 'error'],
    });
    this.hasDatabaseUrl = Boolean(connectionString);
    this.requireDatabase = process.env.REQUIRE_DATABASE === 'true' ||
      (process.env.NODE_ENV === 'production' && process.env.REQUIRE_DATABASE !== 'false');
  }

  async onModuleInit() {
    if (!this.hasDatabaseUrl) {
      this.isConnected = false;
      if (this.requireDatabase) {
        throw new Error('DATABASE_URL is required when REQUIRE_DATABASE is enabled.');
      }
      this.logger.warn(
        'DATABASE_URL not set. Running with persistent in-memory DataStore.',
      );
      return;
    }

    try {
      await this.$connect();
      await this.$queryRaw`SELECT 1`;
      const [schema] = await this.$queryRaw<Array<{
        bookingTableExists: boolean;
        assignmentTableExists: boolean;
        driverTableExists: boolean;
      }>>`SELECT
        to_regclass('public."Booking"') IS NOT NULL AS "bookingTableExists",
        to_regclass('public."Assignment"') IS NOT NULL AS "assignmentTableExists",
        to_regclass('public."DriverProfile"') IS NOT NULL AS "driverTableExists"`;
      if (!schema?.bookingTableExists || !schema.assignmentTableExists || !schema.driverTableExists) {
        throw new Error('Portex booking schema is not deployed.');
      }
      this.isConnected = true;
      this.logger.log('PostgreSQL connection and Portex booking schema verified via Prisma.');
    } catch {
      this.isConnected = false;
      await this.$disconnect().catch(() => undefined);
      if (this.requireDatabase) {
        throw new Error('Prisma Postgres connection failed during API startup.');
      }
      this.logger.warn(
        'Prisma Postgres is unavailable. Continuing with in-memory DataStore.',
      );
    }
  }

  async onModuleDestroy() {
    if (this.isConnected) {
      await this.$disconnect();
    }
  }
}
