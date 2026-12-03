-- ====================================================================
-- PORTEX Logistics Marketplace - Seed Data Script
-- 03_seed_data.sql
-- Seeds Delhi NCR City, 4 Service Zones with PostGIS Geometries,
-- Pricing Rules for all 6 Delhi Vehicle Categories, Operations Admin,
-- Fleet Partner, 6 Verified Drivers and Vehicles with DL Plates.
-- ====================================================================

-- 1. Insert City (Delhi NCR)
INSERT INTO "City" ("id", "name", "state", "code", "timezone", "isActive")
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'Delhi NCR',
    'Delhi',
    'DEL',
    'Asia/Kolkata',
    true
) ON CONFLICT ("code") DO NOTHING;

-- 2. Insert Service Zones with MultiPolygon boundaries across Delhi NCR
-- Zone 1: Central & Old Delhi (Connaught Place & Chandni Chowk)
INSERT INTO "ServiceZone" ("id", "cityId", "name", "boundaryGeoJson", "boundary", "isActive")
VALUES (
    '22222222-2222-2222-2222-222222222221',
    '11111111-1111-1111-1111-111111111111',
    'Central & Old Delhi (Connaught Place & Chandni Chowk)',
    '{
      "type": "MultiPolygon",
      "coordinates": [[[[77.18, 28.60], [77.25, 28.60], [77.25, 28.67], [77.18, 28.67], [77.18, 28.60]]]]
    }'::jsonb,
    ST_Multi(ST_GeomFromGeoJSON('{
      "type": "Polygon",
      "coordinates": [[[77.18, 28.60], [77.25, 28.60], [77.25, 28.67], [77.18, 28.67], [77.18, 28.60]]]
    }')),
    true
) ON CONFLICT ("id") DO NOTHING;

-- Zone 2: South Delhi & Okhla Industrial Area (Nehru Place, Lajpat Nagar, Okhla)
INSERT INTO "ServiceZone" ("id", "cityId", "name", "boundaryGeoJson", "boundary", "isActive")
VALUES (
    '22222222-2222-2222-2222-222222222222',
    '11111111-1111-1111-1111-111111111111',
    'South Delhi & Okhla (Nehru Place & Okhla Ind Area)',
    '{
      "type": "MultiPolygon",
      "coordinates": [[[[77.20, 28.50], [77.30, 28.50], [77.30, 28.58], [77.20, 28.58], [77.20, 28.50]]]]
    }'::jsonb,
    ST_Multi(ST_GeomFromGeoJSON('{
      "type": "Polygon",
      "coordinates": [[[77.20, 28.50], [77.30, 28.50], [77.30, 28.58], [77.20, 28.58], [77.20, 28.50]]]
    }')),
    true
) ON CONFLICT ("id") DO NOTHING;

-- Zone 3: West & North-West Delhi (Punjabi Bagh, Karol Bagh, Rohini)
INSERT INTO "ServiceZone" ("id", "cityId", "name", "boundaryGeoJson", "boundary", "isActive")
VALUES (
    '22222222-2222-2222-2222-222222222223',
    '11111111-1111-1111-1111-111111111111',
    'West & North-West Delhi (Punjabi Bagh & Karol Bagh)',
    '{
      "type": "MultiPolygon",
      "coordinates": [[[[77.10, 28.63], [77.20, 28.63], [77.20, 28.72], [77.10, 28.72], [77.10, 28.63]]]]
    }'::jsonb,
    ST_Multi(ST_GeomFromGeoJSON('{
      "type": "Polygon",
      "coordinates": [[[77.10, 28.63], [77.20, 28.63], [77.20, 28.72], [77.10, 28.72], [77.10, 28.63]]]
    }')),
    true
) ON CONFLICT ("id") DO NOTHING;

-- Zone 4: NCR Hub (Noida & Gurugram Commercial Corridors)
INSERT INTO "ServiceZone" ("id", "cityId", "name", "boundaryGeoJson", "boundary", "isActive")
VALUES (
    '22222222-2222-2222-2222-222222222224',
    '11111111-1111-1111-1111-111111111111',
    'NCR Commercial Hub (Noida Sec 18 & Cyber City)',
    '{
      "type": "MultiPolygon",
      "coordinates": [[[[77.05, 28.45], [77.38, 28.45], [77.38, 28.60], [77.05, 28.60], [77.05, 28.45]]]]
    }'::jsonb,
    ST_Multi(ST_GeomFromGeoJSON('{
      "type": "Polygon",
      "coordinates": [[[77.05, 28.45], [77.38, 28.45], [77.38, 28.60], [77.05, 28.60], [77.05, 28.45]]]
    }')),
    true
) ON CONFLICT ("id") DO NOTHING;

-- 3. Insert Pricing Rules for all 6 Delhi Vehicle Categories
-- 1. Two-Wheeler (up to 20 kg): Base fare ₹60 (initial promo ~₹48)
INSERT INTO "PricingRule" (
    "id", "cityId", "vehicleType", "baseFare", "includedKm", "perKmRate",
    "minFare", "waitingRate", "loadingFee", "platformFee", "taxRate", "isActive", "version"
) VALUES (
    '33333333-3333-3333-3333-333333333331',
    '11111111-1111-1111-1111-111111111111',
    'TWO_WHEELER',
    60.00, 2.00, 10.00, 48.00, 1.50, 0.00, 10.00, 5.00, true, 1
) ON CONFLICT ("id") DO NOTHING;

-- 2. Three-Wheeler (500 kg): Base fare ₹170
INSERT INTO "PricingRule" (
    "id", "cityId", "vehicleType", "baseFare", "includedKm", "perKmRate",
    "minFare", "waitingRate", "loadingFee", "platformFee", "taxRate", "isActive", "version"
) VALUES (
    '33333333-3333-3333-3333-333333333332',
    '11111111-1111-1111-1111-111111111111',
    'THREE_WHEELER',
    170.00, 3.00, 16.00, 170.00, 2.50, 25.00, 15.00, 5.00, true, 1
) ON CONFLICT ("id") DO NOTHING;

-- 3. Three-Wheeler Electric (750 kg): Base fare ₹350
INSERT INTO "PricingRule" (
    "id", "cityId", "vehicleType", "baseFare", "includedKm", "perKmRate",
    "minFare", "waitingRate", "loadingFee", "platformFee", "taxRate", "isActive", "version"
) VALUES (
    '33333333-3333-3333-3333-333333333333',
    '11111111-1111-1111-1111-111111111111',
    'THREE_WHEELER_ELECTRIC',
    350.00, 3.00, 18.00, 350.00, 3.00, 30.00, 20.00, 5.00, true, 1
) ON CONFLICT ("id") DO NOTHING;

-- 4. Tata Ace / Mini Truck (750 kg): Base fare ₹260 (range ₹220-₹350)
INSERT INTO "PricingRule" (
    "id", "cityId", "vehicleType", "baseFare", "includedKm", "perKmRate",
    "minFare", "waitingRate", "loadingFee", "platformFee", "taxRate", "isActive", "version"
) VALUES (
    '33333333-3333-3333-3333-333333333334',
    '11111111-1111-1111-1111-111111111111',
    'TATA_ACE',
    260.00, 3.00, 22.00, 260.00, 3.50, 50.00, 20.00, 5.00, true, 1
) ON CONFLICT ("id") DO NOTHING;

-- 5. Pickup 8ft (1250 kg): Base fare ₹310
INSERT INTO "PricingRule" (
    "id", "cityId", "vehicleType", "baseFare", "includedKm", "perKmRate",
    "minFare", "waitingRate", "loadingFee", "platformFee", "taxRate", "isActive", "version"
) VALUES (
    '33333333-3333-3333-3333-333333333335',
    '11111111-1111-1111-1111-111111111111',
    'PICKUP_8FT',
    310.00, 3.00, 26.00, 310.00, 4.00, 75.00, 25.00, 5.00, true, 1
) ON CONFLICT ("id") DO NOTHING;

-- 6. Tata 407 (2500 kg): Base fare ₹590
INSERT INTO "PricingRule" (
    "id", "cityId", "vehicleType", "baseFare", "includedKm", "perKmRate",
    "minFare", "waitingRate", "loadingFee", "platformFee", "taxRate", "isActive", "version"
) VALUES (
    '33333333-3333-3333-3333-333333333336',
    '11111111-1111-1111-1111-111111111111',
    'TATA_407',
    590.00, 4.00, 35.00, 590.00, 5.00, 120.00, 35.00, 5.00, true, 1
) ON CONFLICT ("id") DO NOTHING;

-- 4. Users in Delhi NCR
-- Ops Admin
INSERT INTO "User" ("id", "phone", "name", "email", "role")
VALUES (
    '44444444-4444-4444-4444-444444444441',
    '+919000000001',
    'Delhi Ops Admin',
    'delhi.ops@portex.in',
    'OPS_ADMIN'
) ON CONFLICT ("phone") DO NOTHING;

-- Fleet Partner Owner
INSERT INTO "User" ("id", "phone", "name", "email", "role")
VALUES (
    '44444444-4444-4444-4444-444444444442',
    '+919000000002',
    'Rajesh Mehra (Delhi Fleet Partner)',
    'rajesh@delhicargoexpress.in',
    'PARTNER_ADMIN'
) ON CONFLICT ("phone") DO NOTHING;

-- 6 Partner Drivers
INSERT INTO "User" ("id", "phone", "name", "email", "role") VALUES
('44444444-4444-4444-4444-444444444443', '+919811001121', 'Ramesh Kumar (Tata Ace)', 'ramesh.delhi@portex.in', 'DRIVER'),
('44444444-4444-4444-4444-444444444444', '+919811001122', 'Satish Verma (3-Wheeler)', 'satish.delhi@portex.in', 'DRIVER'),
('44444444-4444-4444-4444-444444444445', '+919811001123', 'Mohd Irfan (2-Wheeler)', 'irfan.delhi@portex.in', 'DRIVER'),
('44444444-4444-4444-4444-444444444446', '+919811001124', 'Amit Sharma (3W Electric)', 'amit.delhi@portex.in', 'DRIVER'),
('44444444-4444-4444-4444-444444444447', '+919811001125', 'Harpreet Singh (Pickup 8ft)', 'harpreet.delhi@portex.in', 'DRIVER'),
('44444444-4444-4444-4444-444444444448', '+919811001126', 'Balwinder Singh (Tata 407)', 'balwinder.delhi@portex.in', 'DRIVER'),
('44444444-4444-4444-4444-444444444449', '+919876543210', 'Aditya Sharma (Customer)', 'aditya@delhi.customer.in', 'CUSTOMER')
ON CONFLICT ("phone") DO NOTHING;

-- 5. Fleet Partner Record (Delhi Cargo Express LLP)
INSERT INTO "FleetPartner" (
    "id", "ownerUserId", "legalName", "displayName", "status", "gstin", "commissionRate"
) VALUES (
    '55555555-5555-5555-5555-555555555551',
    '44444444-4444-4444-4444-444444444442',
    'Delhi Cargo Express Logistics LLP',
    'Delhi Cargo Express',
    'APPROVED',
    '07AABCL1234D1Z9',
    15.00
) ON CONFLICT ("ownerUserId") DO NOTHING;

-- 6. Driver Profiles (Delhi Locations)
INSERT INTO "DriverProfile" (
    "id", "userId", "partnerId", "status", "licenseRef", "verificationRef", "isOnline", "currentLat", "currentLng", "approvedAt"
) VALUES
('66666666-6666-6666-6666-666666666661', '44444444-4444-4444-4444-444444444443', '55555555-5555-5555-5555-555555555551', 'APPROVED', 'DL0120200009871', 'AADHAAR-DL-9871', true, 28.6315, 77.2167, CURRENT_TIMESTAMP),
('66666666-6666-6666-6666-666666666662', '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555551', 'APPROVED', 'DL0120210004322', 'AADHAAR-DL-4322', true, 28.5494, 77.2533, CURRENT_TIMESTAMP),
('66666666-6666-6666-6666-666666666663', '44444444-4444-4444-4444-444444444445', '55555555-5555-5555-5555-555555555551', 'APPROVED', 'DL0120220008765', 'AADHAAR-DL-8765', true, 28.6506, 77.2303, CURRENT_TIMESTAMP),
('66666666-6666-6666-6666-666666666664', '44444444-4444-4444-4444-444444444446', '55555555-5555-5555-5555-555555555551', 'APPROVED', 'DL0120230001234', 'AADHAAR-DL-1234', true, 28.5355, 77.2730, CURRENT_TIMESTAMP),
('66666666-6666-6666-6666-666666666665', '44444444-4444-4444-4444-444444444447', '55555555-5555-5555-5555-555555555551', 'APPROVED', 'DL0120240005678', 'AADHAAR-DL-5678', true, 28.5699, 77.3220, CURRENT_TIMESTAMP),
('66666666-6666-6666-6666-666666666666', '44444444-4444-4444-4444-444444444448', '55555555-5555-5555-5555-555555555551', 'APPROVED', 'DL0120250009999', 'AADHAAR-DL-9999', true, 28.6692, 77.1264, CURRENT_TIMESTAMP)
ON CONFLICT ("userId") DO NOTHING;

-- 7. Vehicles with Delhi Registration Plates
INSERT INTO "Vehicle" (
    "id", "partnerId", "currentDriverId", "registrationNumber", "type", "capacityKg", "status", "insuranceExpiry", "permitExpiry"
) VALUES
('77777777-7777-7777-7777-777777777771', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666661', 'DL-01-AB-1234', 'TATA_ACE', 750, 'ACTIVE', CURRENT_TIMESTAMP + INTERVAL '1 year', CURRENT_TIMESTAMP + INTERVAL '2 years'),
('77777777-7777-7777-7777-777777777772', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666662', 'DL-02-CD-5678', 'THREE_WHEELER', 500, 'ACTIVE', CURRENT_TIMESTAMP + INTERVAL '1 year', CURRENT_TIMESTAMP + INTERVAL '2 years'),
('77777777-7777-7777-7777-777777777773', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666663', 'DL-03-EF-9012', 'TWO_WHEELER', 20, 'ACTIVE', CURRENT_TIMESTAMP + INTERVAL '1 year', CURRENT_TIMESTAMP + INTERVAL '2 years'),
('77777777-7777-7777-7777-777777777774', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666664', 'DL-04-GH-3456', 'THREE_WHEELER_ELECTRIC', 750, 'ACTIVE', CURRENT_TIMESTAMP + INTERVAL '1 year', CURRENT_TIMESTAMP + INTERVAL '2 years'),
('77777777-7777-7777-7777-777777777775', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666665', 'DL-05-IJ-7890', 'PICKUP_8FT', 1250, 'ACTIVE', CURRENT_TIMESTAMP + INTERVAL '1 year', CURRENT_TIMESTAMP + INTERVAL '2 years'),
('77777777-7777-7777-7777-777777777776', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666666', 'DL-06-KL-2345', 'TATA_407', 2500, 'ACTIVE', CURRENT_TIMESTAMP + INTERVAL '1 year', CURRENT_TIMESTAMP + INTERVAL '2 years')
ON CONFLICT ("registrationNumber") DO NOTHING;
