# Multi-stage production Dockerfile for PORTEX NestJS Modular Monolith API
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency specifications
COPY package*.json ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Install dependencies including devDependencies for build & prisma generate
RUN npm ci

# Copy source code and build configurations
COPY tsconfig*.json ./
COPY nest-cli.json ./
COPY src ./src/

# Generate Prisma Client & compile TypeScript
RUN npx prisma generate
RUN npm run build

# ----------------- Production Stage -----------------
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy generated Prisma Client and compiled artifacts from builder stage
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/dist ./dist
RUN mkdir -p /app/data

EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD sh -c "wget --no-verbose --tries=1 --spider http://localhost:${PORT:-4000}/api/v1/health || exit 1"

CMD ["node", "dist/src/main.js"]
