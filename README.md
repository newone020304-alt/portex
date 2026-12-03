# PORTEX — Delhi NCR Intra-City Logistics Marketplace Platform

PORTEX is a high-reliability, Delhi-centered third-party-driver logistics marketplace (similar to Porter & ParcelGo) built entirely with TypeScript. It connects shippers with verified independent fleet operators and drivers across **6 Delhi vehicle categories**.

---

## 🏛️ 3-App Architecture + Backend API

PORTEX operates on a dedicated **3-app architecture** connected through a central NestJS modular monolith backend:

| Application | Technology | Port | Purpose |
|---|---|---|---|
| **Customer App** (`apps/web`) | Next.js 14, Tailwind, OSM | `http://localhost:3000` | Fare discovery, customer contact input, cargo booking, live OpenStreetMap GPS tracking, Pickup & Delivery OTP display. |
| **Driver Portal** (`apps/driver`) | Next.js 14, Tailwind, Socket.IO | `http://localhost:3002` | Driver onboarding (commercial driving license upload, vehicle details), 20s ride alert broadcasts with audio chime, 5-stage trip stepper, live GPS streamer. |
| **Ops Admin** (`apps/admin`) | Next.js 14, Tailwind, Dark Nav | `http://localhost:3001` | Central dispatch monitoring, active trips overview, fleet management, manual driver dispatch override, revenue ledger. |
| **Backend API** (`apps/api`) | NestJS, Socket.IO, Prisma | `http://localhost:4000/api/v1` | Business logic, fare engine, atomic dispatch cascade, settlements (15% commission), WebSocket gateway (`/events`). |

---

## 🚚 6 Delhi Vehicle Categories & Exact Pricing

All pricing rules are enforced in the NestJS pricing service and database schemas:

1. **Two-Wheelers (up to 20 kg)**: Base fare starts at ₹60 (initial promotional rides from ₹48). Included: 2 km.
2. **Three-Wheeler Ape (500 kg)**: Base fare starts at ₹170. Included: 3 km.
3. **Three-Wheeler Electric EV (750 kg)**: Base fare starts at ₹350. Included: 3 km.
4. **Tata Ace / Mini Truck (750 kg)**: Base fare starts at ₹260 (range ₹220 - ₹350). Included: 3 km.
5. **Pickup 8ft Commercial (1250 kg)**: Base fare starts at ₹310. Included: 3 km.
6. **Tata 407 Heavy Truck (2500 kg)**: Base fare starts at ₹590. Included: 4 km.

---

## 📍 Delhi NCR Coverage & Landmark Zones

- **Central & Old Delhi**: Connaught Place, Chandni Chowk, Karol Bagh
- **South Delhi & Industrial Hubs**: Nehru Place IT Hub, Lajpat Nagar, Okhla Industrial Area Phase-I
- **West & North-West Delhi**: Punjabi Bagh, Rohini
- **NCR Corridors**: Noida Sector 18, Gurugram Cyber City

---

## 🚀 Quick Launch (All 4 Services)

To launch all applications simultaneously in separate PowerShell windows:

```powershell
.\start-all.ps1
```

Or start each service individually:

```powershell
# 1. Backend API (Port 4000)
Set-Location apps\api; npm run dev

# 2. Customer Web App (Port 3000)
Set-Location apps\web; npm run dev

# 3. Standalone Driver Terminal (Port 3002)
Set-Location apps\driver; npm run dev

# 4. Standalone Ops Admin (Port 3001)
Set-Location apps\admin; npm run dev
```

---

## 🗄️ Database Setup & Operational Queries

Scripts are located in `scripts/database/`:

1. **`01_init_postgis.sql`**: Enables PostGIS and UUID extensions.
2. **`02_schema.sql`**: Complete database schema with all 6 vehicle types, audit tables, and spatial GiST indexes.
3. **`03_seed_data.sql`**: Seeds Delhi NCR city (`DEL`), 4 Service Zones with PostGIS MultiPolygons, 6 vehicle pricing rules, fleet partners, and 6 drivers with Delhi `DL` registration plates.
4. **`04_useful_queries.sql`**: Ready-to-run queries for:
   - Proximity search of online drivers within 10 km using PostGIS spherical distance.
   - Live dispatch monitor with OTP verification status.
   - Financial ledger: Gross Merchandise Value, 15% Portex Platform Commission, and 85% Net Driver Payouts.
   - Fleet utilization breakdown by vehicle category.
   - Audit trail of state transitions.
   - Manual dispatch overrides.

### Execute with Docker:
```bash
docker compose up -d postgres redis
```

### Execute with psql:
```bash
psql -U postgres -c "CREATE DATABASE portex;"
psql -U postgres -d portex -f scripts/database/01_init_postgis.sql
psql -U postgres -d portex -f scripts/database/02_schema.sql
psql -U postgres -d portex -f scripts/database/03_seed_data.sql
psql -U postgres -d portex -f scripts/database/04_useful_queries.sql
```

### Prisma Postgres

The API uses Prisma ORM 7 with `@prisma/adapter-pg`. Set `DATABASE_URL` in `apps/api/.env`; keep the database URL out of frontend environment variables. The existing Portex schema is in `apps/api/prisma/schema.prisma`, and its initial migration is tracked in `apps/api/prisma/migrations/`.

Use `npm run prisma:generate` and `npm run prisma:migrate -- --name <migration>` for local schema changes. Use `npm run prisma:deploy` to apply checked-in migrations to a deployed database. The API's health response reports Prisma connectivity separately from application persistence: the current domain services still use the in-memory `DataStore`, so booking and driver records are not yet persisted through Prisma.

### Upstash Redis

The Nest API uses Upstash for driver GPS, online heartbeats, and write-endpoint rate limits. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in `apps/api/.env` (local) or the API deployment environment. The matching keys are listed in `apps/api/.env.example`; keep the token server-side.

The API updates the driver's GEO position on GPS reports and refreshes the heartbeat at most every two minutes. Rate limiting applies to auth and booking routes (30 requests per minute per client IP); it is disabled in local development until Upstash credentials are present and required in production. Health checks reuse a Redis ping result for 60 seconds to avoid spending a command on every probe.

The project-scoped Upstash MCP connection is configured in `.codex/config.toml`. Reopen this project in Codex and complete Upstash's OAuth prompt to list the `portex` database and load its REST credentials. The user-provided Upstash database ID was not enough to derive its REST URL or token without that authenticated lookup.
