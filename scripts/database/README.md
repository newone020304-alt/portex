# PORTEX — Database Scripts & Operations SQL Guide

This directory contains production-grade PostgreSQL + PostGIS database initialization scripts, schemas, Delhi NCR seed data, and operational SQL queries for PORTEX.

## Files Overview

| File | Purpose |
|---|---|
| `01_init_postgis.sql` | Enables `postgis`, `uuid-ossp`, and `pgcrypto` extensions. |
| `02_schema.sql` | Full schema with enums (including all 6 vehicle types), tables, foreign keys, GiST spatial indexes, and audit triggers. |
| `03_seed_data.sql` | Delhi NCR master seed: 4 Service Zones (Connaught Place, Nehru Place/Okhla, West Delhi, NCR Corridor), Pricing Rules for all 6 vehicle categories, Admin, Partner, and 6 Verified Drivers with DL registration plates. |
| `04_useful_queries.sql` | **Ready-to-run operational queries:** Spatial PostGIS driver proximity search, live trip dispatch monitoring, 15% platform commission financial summaries, fleet utilization by category, and audit trail. |
| `run-all.sql` | Master chaining script that runs 01, 02, and 03 in sequence. |

---

## 1. Quick Start with Docker (Postgres + PostGIS)

Run PostgreSQL with PostGIS pre-configured from the repository root:

```bash
docker compose up -d postgres redis
```

The database container automatically mounts and executes the SQL scripts upon first start.

- **Host:** `localhost`
- **Port:** `5432`
- **User:** `postgres`
- **Password:** `portexpassword`
- **Database:** `portex`

---

## 2. Running Against Local PostgreSQL / AWS RDS

If you have a local PostgreSQL 15+ installation or an AWS RDS PostGIS instance:

```bash
# 1. Create the database
psql -U postgres -c "CREATE DATABASE portex;"

# 2. Execute schema & seed data
psql -U postgres -d portex -f scripts/database/01_init_postgis.sql
psql -U postgres -d portex -f scripts/database/02_schema.sql
psql -U postgres -d portex -f scripts/database/03_seed_data.sql

# 3. Test running the operational queries
psql -U postgres -d portex -f scripts/database/04_useful_queries.sql
```

---

## 3. Operational Queries Included (`04_useful_queries.sql`)

1. **Geospatial Proximity Query**: PostGIS spherical distance query to find nearest online drivers within 10 km of Connaught Place (Lat `28.6304`, Lng `77.2177`).
2. **Dispatch Monitor**: Live query showing all active trips in `CONFIRMED`, `SEARCHING_DRIVER`, `ASSIGNED`, `DRIVER_ARRIVING`, `IN_TRANSIT` with pickup & delivery OTPs.
3. **Financial Ledger & Commissions**: Aggregates total GMV, 15% Portex Platform Commission, and 85% Net Payable to Driver Partners.
4. **Fleet Availability**: Real-time count of online vs offline vehicles for each of the 6 vehicle categories.
5. **Audit Trail**: Step-by-step transition history of booking state transitions.
6. **Ops Override**: Manual assignment SQL query for administrative dispatch overrides.
