import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { upstashWriteRateLimit } from './middleware/upstash-rate-limit.middleware';

async function bootstrap() {
  const logger = new Logger('PORTEX-Bootstrap');
  const app = await NestFactory.create(AppModule);

  if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN)
  ) {
    logger.warn('Upstash Redis credentials not configured; using in-memory rate limiting.');
  }

  // Protect write-heavy endpoints while avoiding Redis command usage for normal reads.
  app.use(['/api/v1/auth', '/api/v1/bookings'], upstashWriteRateLimit);

  // Keep credentialed cross-origin requests scoped to the shipped app origins.
  const normalizeOrigin = (value: string) => value.trim().replace(/\/+$/, '');
  const envOrigins = [
    ...(process.env.CORS_ORIGINS || '').split(','),
    process.env.DRIVER_APP_URL || '',
    process.env.ADMIN_APP_URL || '',
    process.env.CUSTOMER_APP_URL || '',
  ]
    .map(normalizeOrigin)
    .filter(Boolean);

  const allowedOrigins = new Set([
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'https://localhost',
    'capacitor://localhost',
    ...envOrigins,
  ]);
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(normalizeOrigin(origin))) return callback(null, true);
      return callback(new Error(`Origin not allowed by CORS: ${origin}`), false);
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Global API Prefix
  app.setGlobalPrefix('api/v1');

  // Swagger OpenAPI Documentation
  const config = new DocumentBuilder()
    .setTitle('PORTEX Logistics API')
    .setDescription('Customer, driver, and dispatch API for Portex freight bookings.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = process.env.PORT || 4000;
  await app.listen(port, '0.0.0.0');

  logger.log(`PORTEX Backend API running on http://localhost:${port}/api/v1`);
  logger.log(`Swagger OpenAPI Documentation: http://localhost:${port}/docs`);
  logger.log(`Real-Time Socket.IO WebSocket Gateway on ws://localhost:${port}/events`);
}

bootstrap();

