# PORTEX — Database Schema & Relations Specification

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    City ||--o{ ServiceZone : "contains"
    City ||--o{ PricingRule : "defines"
    City ||--o{ Booking : "hosts"
    ServiceZone ||--o{ PricingRule : "overrides"

    User ||--o| FleetPartner : "owns"
    User ||--o| DriverProfile : "operates as"
    User ||--o{ Booking : "books"

    FleetPartner ||--o{ DriverProfile : "employs"
    FleetPartner ||--o{ Vehicle : "owns"
    FleetPartner ||--o{ PartnerLedgerEntry : "has"

    DriverProfile ||--o{ Vehicle : "assigned to"
    DriverProfile ||--o{ Assignment : "receives"

    Vehicle ||--o{ Assignment : "serves"

    Quote ||--o| Booking : "generates"
    Booking ||--o{ Assignment : "dispatches"
    Booking ||--o{ BookingStatusHistory : "tracks"
    Booking ||--o{ Payment : "settles"
    Booking ||--o| Invoice : "issues"
    Booking ||--o{ PartnerLedgerEntry : "accrues"

    Assignment ||--o{ TrackingPoint : "records"
```

---

## 2. Enumerated Types

```sql
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'DRIVER', 'PARTNER_ADMIN', 'OPS_ADMIN', 'SUPER_ADMIN');
CREATE TYPE "PartnerStatus" AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED');
CREATE TYPE "DriverStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');
CREATE TYPE "VehicleType" AS ENUM ('TWO_WHEELER', 'THREE_WHEELER', 'TATA_ACE');
CREATE TYPE "VehicleStatus" AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE');
CREATE TYPE "BookingStatus" AS ENUM (
  'PENDING_PAYMENT',
  'CONFIRMED',
  'SEARCHING_DRIVER',
  'ASSIGNED',
  'DRIVER_ARRIVING',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'NO_DRIVER_FOUND',
  'PAYMENT_FAILED'
);
CREATE TYPE "PaymentMode" AS ENUM ('ONLINE', 'COD');
CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED');
CREATE TYPE "AssignmentStatus" AS ENUM ('OFFERED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED', 'COMPLETED');
CREATE TYPE "LedgerEntryType" AS ENUM ('TRIP_EARNING', 'PLATFORM_COMMISSION', 'COD_COLLECTION', 'ADJUSTMENT', 'PAYOUT');
CREATE TYPE "LedgerDirection" AS ENUM ('CREDIT', 'DEBIT');
```

---

## 3. Financial Invariants & Numeric Rules
- All currency fields (`baseFare`, `totalAmount`, `amount`, `subtotal`, `taxAmount`) strictly use `DECIMAL(12, 2)`.
- Platform commission rate uses `DECIMAL(5, 2)` (e.g. 15.00%).
- Coordinates are stored with `DECIMAL(10, 7)` precision (accuracy to $< 1.1\text{cm}$).
- Spatial boundaries in `ServiceZone` utilize PostGIS `GEOMETRY(MultiPolygon, 4326)` indexed with GiST.

