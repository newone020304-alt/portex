import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // The fallback allows Prisma Client generation in container builds where
    // runtime secrets are intentionally unavailable. Migrations still need
    // DATABASE_URL to point at the real database.
    url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/portex',
  },
});
