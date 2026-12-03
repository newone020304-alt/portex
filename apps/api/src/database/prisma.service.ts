import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly hasDatabaseUrl: boolean;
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
  }

  async onModuleInit() {
    if (!this.hasDatabaseUrl) {
      this.isConnected = false;
      this.logger.warn(
        'DATABASE_URL not set. Running with persistent in-memory DataStore.',
      );
      return;
    }

    try {
      await this.$connect();
      this.isConnected = true;
      this.logger.log('Successfully connected to PostgreSQL via Prisma');
    } catch {
      this.isConnected = false;
      if (process.env.REQUIRE_DATABASE === 'true') {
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
