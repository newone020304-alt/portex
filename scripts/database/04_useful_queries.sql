-- ====================================================================
-- PORTEX Logistics Marketplace - Production SQL Operational Queries
-- 04_useful_queries.sql
-- Run these queries directly in PostgreSQL / pgAdmin / psql
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. GEOSPATIAL: Find Nearest Online Drivers to a Delhi Location
-- (e.g. Connaught Place: Lat 28.6304, Lng 77.2177 within 10 km radius)
-- --------------------------------------------------------------------
SELECT 
    dp."id" AS driver_id,
    u."name" AS driver_name,
    u."phone" AS driver_phone,
    v."type" AS vehicle_type,
    v."registrationNumber" AS plate_number,
    dp."currentLat",
    dp."currentLng",
    -- Distance in kilometers using spherical approximation (or ST_DistanceSphere in PostGIS)
    ROUND(
        (6371 * acos(
            cos(radians(28.6304)) * cos(radians(dp."currentLat")) *
            cos(radians(dp."currentLng") - radians(77.2177)) +
            sin(radians(28.6304)) * sin(radians(dp."currentLat"))
        ))::numeric, 2
    ) AS distance_km
FROM "DriverProfile" dp
JOIN "User" u ON u."id" = dp."userId"
JOIN "Vehicle" v ON v."currentDriverId" = dp."id"
WHERE dp."isOnline" = true
  AND dp."status" = 'APPROVED'
  AND (6371 * acos(
        cos(radians(28.6304)) * cos(radians(dp."currentLat")) *
        cos(radians(dp."currentLng") - radians(77.2177)) +
        sin(radians(28.6304)) * sin(radians(dp."currentLat"))
      )) <= 10.0
ORDER BY distance_km ASC;


-- --------------------------------------------------------------------
-- 2. DISPATCH MONITOR: Active Trips in Transit or Arriving
-- --------------------------------------------------------------------
SELECT 
    b."bookingNumber",
    b."status",
    b."vehicleType",
    b."pickupAddress",
    b."dropAddress",
    b."distanceKm",
    b."totalAmount",
    b."paymentMode",
    b."pickupOtp",
    b."deliveryOtp",
    u_cust."name" AS customer_name,
    u_cust."phone" AS customer_phone,
    u_drv."name" AS driver_name,
    u_drv."phone" AS driver_phone,
    v."registrationNumber" AS vehicle_plate,
    b."createdAt"
FROM "Booking" b
LEFT JOIN "User" u_cust ON u_cust."id" = b."customerId"
LEFT JOIN "DriverProfile" dp ON dp."id" = b."assignedDriverId"
LEFT JOIN "User" u_drv ON u_drv."id" = dp."userId"
LEFT JOIN "Vehicle" v ON v."currentDriverId" = dp."id"
WHERE b."status" IN ('CONFIRMED', 'SEARCHING_DRIVER', 'ASSIGNED', 'DRIVER_ARRIVING', 'PICKED_UP', 'IN_TRANSIT')
ORDER BY b."createdAt" DESC;


-- --------------------------------------------------------------------
-- 3. FINANCIAL SUMMARY: 15% Platform Commission & Driver Payouts
-- --------------------------------------------------------------------
SELECT 
    COUNT(b."id") AS total_completed_trips,
    COALESCE(SUM(b."totalAmount"), 0) AS gross_merchandise_value,
    -- 15% Portex Platform Commission
    ROUND((COALESCE(SUM(b."totalAmount"), 0) * 0.15)::numeric, 2) AS portex_commission_15_pct,
    -- 85% Net Payable to Driver Partners
    ROUND((COALESCE(SUM(b."totalAmount"), 0) * 0.85)::numeric, 2) AS net_partner_payout_85_pct,
    ROUND(AVG(b."totalAmount")::numeric, 2) AS average_order_value,
    ROUND(AVG(b."distanceKm")::numeric, 2) AS average_trip_km
FROM "Booking" b
WHERE b."status" IN ('DELIVERED', 'COMPLETED');


-- --------------------------------------------------------------------
-- 4. FLEET BREAKDOWN: Fleet Availability by Delhi Vehicle Category
-- --------------------------------------------------------------------
SELECT 
    v."type" AS vehicle_category,
    COUNT(v."id") AS total_registered,
    COUNT(CASE WHEN dp."isOnline" = true THEN 1 END) AS currently_online,
    COUNT(CASE WHEN dp."isOnline" = false OR dp."isOnline" IS NULL THEN 1 END) AS currently_offline,
    pr."baseFare" AS base_fare_inr,
    pr."perKmRate" AS per_km_rate_inr
FROM "Vehicle" v
LEFT JOIN "DriverProfile" dp ON dp."id" = v."currentDriverId"
LEFT JOIN "PricingRule" pr ON pr."vehicleType" = v."type" AND pr."isActive" = true
GROUP BY v."type", pr."baseFare", pr."perKmRate"
ORDER BY pr."baseFare" ASC;


-- --------------------------------------------------------------------
-- 5. AUDIT TRAIL: Step-by-Step Status Transitions for a Booking
-- (Replace 'ORDER_NUMBER' with desired booking number, e.g. 'BK-202611-0001')
-- --------------------------------------------------------------------
SELECT 
    bsh."fromStatus",
    bsh."toStatus",
    bsh."reason",
    bsh."createdAt" AS transition_time,
    u."name" AS initiated_by_user
FROM "BookingStatusHistory" bsh
JOIN "Booking" b ON b."id" = bsh."bookingId"
LEFT JOIN "User" u ON u."id" = bsh."createdById"
WHERE b."bookingNumber" = 'BK-202611-0001'
ORDER BY bsh."createdAt" ASC;


-- --------------------------------------------------------------------
-- 6. OPS OVERRIDE: Manually Assign a Driver to a Pending Booking
-- (Replace 'BOOKING_UUID' and 'DRIVER_UUID' with actual IDs)
-- --------------------------------------------------------------------
-- UPDATE "Booking"
-- SET 
--     "assignedDriverId" = '66666666-6666-6666-6666-666666666661',
--     "status" = 'ASSIGNED',
--     "updatedAt" = CURRENT_TIMESTAMP
-- WHERE "id" = 'ENTER_BOOKING_UUID_HERE'
--   AND "status" = 'SEARCHING_DRIVER';


-- --------------------------------------------------------------------
-- 7. REVENUE REPORT: Daily Breakdown by Vehicle Category
-- --------------------------------------------------------------------
SELECT 
    DATE(b."createdAt") AS delivery_date,
    b."vehicleType",
    COUNT(b."id") AS bookings_count,
    SUM(b."totalAmount") AS total_revenue_inr,
    ROUND((SUM(b."totalAmount") * 0.15)::numeric, 2) AS portex_commission_inr,
    ROUND((SUM(b."totalAmount") * 0.85)::numeric, 2) AS driver_earnings_inr
FROM "Booking" b
WHERE b."status" IN ('DELIVERED', 'COMPLETED')
GROUP BY DATE(b."createdAt"), b."vehicleType"
ORDER BY delivery_date DESC, total_revenue_inr DESC;
