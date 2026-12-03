-- ====================================================================
-- PORTEX Logistics Marketplace - Master SQL Execution Script
-- run-all.sql
-- Executes extension setup, schema creation, and master seed data.
-- Run command: psql -U postgres -d portex -f scripts/database/run-all.sql
-- ====================================================================

\echo '-----------------------------------------------'
\echo '1. Initializing PostGIS and Spatial Extensions...'
\echo '-----------------------------------------------'
\i 01_init_postgis.sql

\echo '-----------------------------------------------'
\echo '2. Applying Database Schema, Enums & Indexes...'
\echo '-----------------------------------------------'
\i 02_schema.sql

\echo '-----------------------------------------------'
\echo '3. Seeding Master Cities, Zones, Pricing & Fleets...'
\echo '-----------------------------------------------'
\i 03_seed_data.sql

\echo '==============================================='
\echo 'PORTEX Database Initialization Completed Successfully!'
\echo '==============================================='

