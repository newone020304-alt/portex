-- ====================================================================
-- PORTEX Logistics Marketplace - Database Schema
-- 02_schema.sql
-- Production schema with PostgreSQL + PostGIS, Strict Foreign Keys,
-- B-Tree & GiST Spatial Indexes, and Auditable Financial Invariants.
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. ENUMS
-- --------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'DRIVER', 'PARTNER_ADMIN', 'OPS_ADMIN', 'SUPER_ADMIN');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "PartnerStatus" AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "DriverStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "VehicleType" AS ENUM ('TWO_WHEELER', 'THREE_WHEELER', 'THREE_WHEELER_ELECTRIC', 'TATA_ACE', 'PICKUP_8FT', 'TATA_407');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "VehicleStatus" AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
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
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "PaymentMode" AS ENUM ('ONLINE', 'COD');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "AssignmentStatus" AS ENUM ('OFFERED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED', 'COMPLETED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "LedgerEntryType" AS ENUM ('TRIP_EARNING', 'PLATFORM_COMMISSION', 'COD_COLLECTION', 'ADJUSTMENT', 'PAYOUT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "LedgerDirection" AS ENUM ('CREDIT', 'DEBIT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- --------------------------------------------------------------------
-- 2. CORE MASTER & GEOSPATIAL TABLES
-- --------------------------------------------------------------------

-- Cities table
CREATE TABLE IF NOT EXISTS "City" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "name" VARCHAR(100) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "code" VARCHAR(20) NOT NULL UNIQUE,
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Service Zones with PostGIS MultiPolygon boundary
CREATE TABLE IF NOT EXISTS "ServiceZone" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "cityId" UUID NOT NULL REFERENCES "City"("id") ON DELETE RESTRICT,
    "name" VARCHAR(150) NOT NULL,
    "boundaryGeoJson" JSONB NOT NULL,
    "boundary" GEOMETRY(MultiPolygon, 4326),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "service_zone_city_active_idx" ON "ServiceZone"("cityId", "isActive");
CREATE INDEX IF NOT EXISTS "service_zone_boundary_gist_idx" ON "ServiceZone" USING GIST ("boundary");

-- Pricing Rules Table
CREATE TABLE IF NOT EXISTS "PricingRule" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "cityId" UUID NOT NULL REFERENCES "City"("id") ON DELETE RESTRICT,
    "serviceZoneId" UUID REFERENCES "ServiceZone"("id") ON DELETE SET NULL,
    "vehicleType" "VehicleType" NOT NULL,
    "baseFare" NUMERIC(12, 2) NOT NULL,
    "includedKm" NUMERIC(8, 2) NOT NULL,
    "perKmRate" NUMERIC(12, 2) NOT NULL,
    "minFare" NUMERIC(12, 2) NOT NULL,
    "waitingRate" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    "loadingFee" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    "platformFee" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    "taxRate" NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INT NOT NULL DEFAULT 1,
    "effectiveFrom" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "pricing_rule_lookup_idx" ON "PricingRule"("cityId", "vehicleType", "isActive");

-- --------------------------------------------------------------------
-- 3. IDENTITY, FLEET & DRIVER TABLES
-- --------------------------------------------------------------------

-- Users table
CREATE TABLE IF NOT EXISTS "User" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "phone" VARCHAR(20) NOT NULL UNIQUE,
    "name" VARCHAR(150),
    "email" VARCHAR(255) UNIQUE,
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "user_role_idx" ON "User"("role");

-- Fleet Partners table
CREATE TABLE IF NOT EXISTS "FleetPartner" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "ownerUserId" UUID NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE RESTRICT,
    "legalName" VARCHAR(255) NOT NULL,
    "displayName" VARCHAR(255) NOT NULL,
    "status" "PartnerStatus" NOT NULL DEFAULT 'PENDING',
    "gstin" VARCHAR(20),
    "commissionRate" NUMERIC(5, 2) NOT NULL DEFAULT 15.00,
    "bankAccountNumber" VARCHAR(50),
    "bankIfscCode" VARCHAR(20),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "fleet_partner_status_idx" ON "FleetPartner"("status");

-- Driver Profiles table
CREATE TABLE IF NOT EXISTS "DriverProfile" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
    "partnerId" UUID NOT NULL REFERENCES "FleetPartner"("id") ON DELETE RESTRICT,
    "status" "DriverStatus" NOT NULL DEFAULT 'PENDING',
    "licenseRef" VARCHAR(100),
    "verificationRef" VARCHAR(100),
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "currentLat" NUMERIC(10, 7),
    "currentLng" NUMERIC(10, 7),
    "lastLocationAt" TIMESTAMPTZ,
    "approvedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "driver_partner_status_idx" ON "DriverProfile"("partnerId", "status");
CREATE INDEX IF NOT EXISTS "driver_online_presence_idx" ON "DriverProfile"("status", "isOnline") WHERE "status" = 'APPROVED';

-- Vehicles table
CREATE TABLE IF NOT EXISTS "Vehicle" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "partnerId" UUID NOT NULL REFERENCES "FleetPartner"("id") ON DELETE RESTRICT,
    "currentDriverId" UUID REFERENCES "DriverProfile"("id") ON DELETE SET NULL,
    "registrationNumber" VARCHAR(50) NOT NULL UNIQUE,
    "type" "VehicleType" NOT NULL,
    "capacityKg" INT,
    "status" "VehicleStatus" NOT NULL DEFAULT 'PENDING',
    "insuranceExpiry" TIMESTAMPTZ,
    "permitExpiry" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "vehicle_partner_status_type_idx" ON "Vehicle"("partnerId", "status", "type");
CREATE INDEX IF NOT EXISTS "vehicle_driver_idx" ON "Vehicle"("currentDriverId");

-- --------------------------------------------------------------------
-- 4. BOOKING, QUOTES & ASSIGNMENT TABLES
-- --------------------------------------------------------------------

-- Quotes Table (Temporary 10m price estimates)
CREATE TABLE IF NOT EXISTS "Quote" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "customerId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "vehicleType" "VehicleType" NOT NULL,
    "pickupAddress" TEXT NOT NULL,
    "dropAddress" TEXT NOT NULL,
    "pickupLat" NUMERIC(10, 7) NOT NULL,
    "pickupLng" NUMERIC(10, 7) NOT NULL,
    "dropLat" NUMERIC(10, 7) NOT NULL,
    "dropLng" NUMERIC(10, 7) NOT NULL,
    "distanceMeters" INT NOT NULL,
    "durationSeconds" INT NOT NULL,
    "fareBreakdown" JSONB NOT NULL,
    "totalAmount" NUMERIC(12, 2) NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "quote_customer_expiry_idx" ON "Quote"("customerId", "expiresAt");

-- Bookings Table (Core logistics orders)
CREATE TABLE IF NOT EXISTS "Booking" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "bookingNumber" VARCHAR(50) NOT NULL UNIQUE,
    "customerId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
    "cityId" UUID NOT NULL REFERENCES "City"("id") ON DELETE RESTRICT,
    "quoteId" UUID UNIQUE REFERENCES "Quote"("id") ON DELETE SET NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "paymentMode" "PaymentMode" NOT NULL DEFAULT 'COD',
    "pickupAddress" TEXT NOT NULL,
    "pickupLat" NUMERIC(10, 7) NOT NULL,
    "pickupLng" NUMERIC(10, 7) NOT NULL,
    "dropAddress" TEXT NOT NULL,
    "dropLat" NUMERIC(10, 7) NOT NULL,
    "dropLng" NUMERIC(10, 7) NOT NULL,
    "vehicleType" "VehicleType" NOT NULL,
    "goodsDescription" TEXT,
    "goodsWeightKg" NUMERIC(8, 2),
    "scheduledFor" TIMESTAMPTZ,
    "distanceMeters" INT NOT NULL,
    "durationSeconds" INT NOT NULL,
    "fareSnapshot" JSONB NOT NULL,
    "totalAmount" NUMERIC(12, 2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "pickupOtp" VARCHAR(6),
    "deliveryOtp" VARCHAR(6),
    "trackingTokenHash" VARCHAR(128),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "booking_customer_created_idx" ON "Booking"("customerId", "createdAt");
CREATE INDEX IF NOT EXISTS "booking_city_status_created_idx" ON "Booking"("cityId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "booking_status_idx" ON "Booking"("status");

-- Booking Status History Table (Audit Trail)
CREATE TABLE IF NOT EXISTS "BookingStatusHistory" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "bookingId" UUID NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE,
    "fromStatus" "BookingStatus",
    "toStatus" "BookingStatus" NOT NULL,
    "actorUserId" UUID REFERENCES "User"("id") ON DELETE SET NULL,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "booking_status_history_booking_idx" ON "BookingStatusHistory"("bookingId", "createdAt");

-- Assignments Table (Driver offers & dispatch allocations)
CREATE TABLE IF NOT EXISTS "Assignment" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "bookingId" UUID NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE,
    "driverId" UUID NOT NULL REFERENCES "DriverProfile"("id") ON DELETE RESTRICT,
    "vehicleId" UUID NOT NULL REFERENCES "Vehicle"("id") ON DELETE RESTRICT,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'OFFERED',
    "attemptNumber" INT NOT NULL DEFAULT 1,
    "offeredAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "acceptedAt" TIMESTAMPTZ,
    "completedAt" TIMESTAMPTZ,
    "CONSTRAINT" "assignment_booking_attempt_unique" UNIQUE ("bookingId", "attemptNumber")
);

CREATE INDEX IF NOT EXISTS "assignment_driver_status_idx" ON "Assignment"("driverId", "status");
CREATE INDEX IF NOT EXISTS "assignment_booking_status_idx" ON "Assignment"("bookingId", "status");

-- --------------------------------------------------------------------
-- 5. PAYMENTS, TELEMETRY & SETTLEMENT TABLES
-- --------------------------------------------------------------------

-- Payments Table (Future-ready for Razorpay and COD)
CREATE TABLE IF NOT EXISTS "Payment" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "bookingId" UUID NOT NULL REFERENCES "Booking"("id") ON DELETE RESTRICT,
    "provider" VARCHAR(50) NOT NULL DEFAULT 'MANUAL', -- 'MOCK', 'COD', 'RAZORPAY'
    "providerOrderId" VARCHAR(100) UNIQUE,
    "providerPaymentId" VARCHAR(100) UNIQUE,
    "amount" NUMERIC(12, 2) NOT NULL,
    "mode" "PaymentMode" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "payment_booking_status_idx" ON "Payment"("bookingId", "status");

-- Payment Webhook Events Table (Deduplication)
CREATE TABLE IF NOT EXISTS "PaymentWebhookEvent" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "providerEventId" VARCHAR(150) NOT NULL UNIQUE,
    "eventType" VARCHAR(100) NOT NULL,
    "processedAt" TIMESTAMPTZ,
    "receivedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payload" JSONB NOT NULL
);

-- Tracking Points Table (GPS Trails)
CREATE TABLE IF NOT EXISTS "TrackingPoint" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "assignmentId" UUID NOT NULL REFERENCES "Assignment"("id") ON DELETE CASCADE,
    "lat" NUMERIC(10, 7) NOT NULL,
    "lng" NUMERIC(10, 7) NOT NULL,
    "accuracy" DOUBLE PRECISION,
    "heading" DOUBLE PRECISION,
    "speed" DOUBLE PRECISION,
    "recordedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "tracking_point_assignment_idx" ON "TrackingPoint"("assignmentId", "recordedAt");

-- Invoices Table
CREATE TABLE IF NOT EXISTS "Invoice" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "bookingId" UUID NOT NULL UNIQUE REFERENCES "Booking"("id") ON DELETE RESTRICT,
    "invoiceNumber" VARCHAR(100) NOT NULL UNIQUE,
    "subtotal" NUMERIC(12, 2) NOT NULL,
    "taxAmount" NUMERIC(12, 2) NOT NULL,
    "total" NUMERIC(12, 2) NOT NULL,
    "pdfUrl" TEXT,
    "issuedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Partner Financial Ledger Entries Table
CREATE TABLE IF NOT EXISTS "PartnerLedgerEntry" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "partnerId" UUID NOT NULL REFERENCES "FleetPartner"("id") ON DELETE RESTRICT,
    "bookingId" UUID REFERENCES "Booking"("id") ON DELETE SET NULL,
    "type" "LedgerEntryType" NOT NULL,
    "direction" "LedgerDirection" NOT NULL,
    "amount" NUMERIC(12, 2) NOT NULL,
    "reference" TEXT,
    "idempotencyKey" VARCHAR(150) NOT NULL UNIQUE,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "partner_ledger_partner_created_idx" ON "PartnerLedgerEntry"("partnerId", "createdAt");

-- Auto update timestamp trigger function
CREATE OR REPLACE FUNCTION update_timestamp_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW."updatedAt" = CURRENT_TIMESTAMP;
   RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

DO $$
BEGIN
    DROP TRIGGER IF EXISTS update_booking_timestamp ON "Booking";
    CREATE TRIGGER update_booking_timestamp BEFORE UPDATE ON "Booking" FOR EACH ROW EXECUTE PROCEDURE update_timestamp_column();

    DROP TRIGGER IF EXISTS update_user_timestamp ON "User";
    CREATE TRIGGER update_user_timestamp BEFORE UPDATE ON "User" FOR EACH ROW EXECUTE PROCEDURE update_timestamp_column();

    DROP TRIGGER IF EXISTS update_partner_timestamp ON "FleetPartner";
    CREATE TRIGGER update_partner_timestamp BEFORE UPDATE ON "FleetPartner" FOR EACH ROW EXECUTE PROCEDURE update_timestamp_column();

    DROP TRIGGER IF EXISTS update_driver_timestamp ON "DriverProfile";
    CREATE TRIGGER update_driver_timestamp BEFORE UPDATE ON "DriverProfile" FOR EACH ROW EXECUTE PROCEDURE update_timestamp_column();

    DROP TRIGGER IF EXISTS update_vehicle_timestamp ON "Vehicle";
    CREATE TRIGGER update_vehicle_timestamp BEFORE UPDATE ON "Vehicle" FOR EACH ROW EXECUTE PROCEDURE update_timestamp_column();
EXCEPTION WHEN OTHERS THEN null;
END $$;

