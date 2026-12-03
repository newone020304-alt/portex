-- ====================================================================
-- PORTEX Logistics Marketplace - Database Initialization Script
-- 01_init_postgis.sql
-- Enables PostGIS spatial extensions and UUID extensions
-- ====================================================================

-- 1. Create pgcrypto or uuid-ossp for UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Create PostGIS extension for spatial queries and polygon geofences
CREATE EXTENSION IF NOT EXISTS postgis;

-- Check and display postgis version
SELECT PostGIS_Version();

