# PORTEX — Software Requirements Specification (SRS)
**Version:** 1.0.0 (Production Blueprint)  
**Author:** Solo Engineering Architecture  
**Target Market:** Single-City Third-Party Logistics Marketplace (Porter Model)  
**Initial Vehicle Classes:** Two-Wheeler (2W), Three-Wheeler (3W), Tata Ace (Mini Truck)  

---

## 1. Executive Summary & Business Objective
PORTEX is a high-reliability intra-city on-demand logistics marketplace connecting individual & business customers who need cargo transport with verified, independent third-party fleet partners and drivers.

PORTEX does **not** own vehicles or employ drivers directly. The platform acts as a market maker and coordination engine responsible for:
1. Dynamic, rule-based, reproducible fare pricing.
2. Geospatial serviceability checks and route estimation.
3. Automated dispatch and low-latency driver allocation.
4. Live telemetry, driver presence, and recipient GPS tracking.
5. Invoicing, Cash on Delivery (COD) collection, commission computation (15%), and partner settlements.

---

## 2. User Classes and Personas
1. **Customer (Individual / SME / Enterprise)**:
   - Needs immediate or scheduled goods transport.
   - Requires guaranteed pricing upfront, transparent vehicle types, driver verification, and live tracking.
   - Pays via COD or digital channels; requires GST invoices.

2. **Fleet Partner (Supplier / Vehicle Owner)**:
   - Owns 1 to 50+ commercial vehicles.
   - Manages drivers, adds vehicle RC/Insurance/Permits, and monitors fleet utilization.
   - Requires transparent ledger entries, commission breakdown, and weekly payout records.

3. **Driver Partner**:
   - Operates the vehicle on the ground.
   - Requires simple mobile interface with online/offline toggle, loud trip offers with clear pay, turn-by-turn navigation, OTP pickup/delivery validation, and cash reconciliation.

4. **Operations / Super Admin**:
   - Monitors live city health, service zone polygons, active assignments, and driver supply.
   - Manages manual dispatch overrides, KYC approvals, disputes, and pricing rules.

---

## 3. System Scope & Feature Requirements

### 3.1 Authentication & RBAC
- **Requirement AUTH-01**: Mobile number + OTP authentication for customers and drivers.
- **Requirement AUTH-02**: Email/Password + OTP or MFA for Fleet Partners and Admins.
- **Requirement AUTH-03**: Secure JWT session management with rotating refresh tokens and token revocation.
- **Requirement AUTH-04**: Role-Based Access Control enforcing strict tenant and record-level isolation. Fleet partners can never view other partners' vehicles, drivers, or financial ledgers.

### 3.2 Pricing & Quotes Engine
- **Requirement PRICE-01**: Configurable multi-tier fare formula:
  $$\text{DistanceCharge} = \max(0, \text{Distance} - \text{IncludedKm}) \times \text{PerKmRate}$$
  $$\text{Subtotal} = \text{BaseFare} + \text{DistanceCharge} + \text{WaitingCharge} + \text{LoadingFee} + \text{PlatformFee}$$
  $$\text{TotalFare} = \max(\text{MinFare}, \text{Subtotal}) + \text{Tax}$$
- **Requirement PRICE-02**: Fares calculated server-side only. Client prices are never trusted.
- **Requirement PRICE-03**: Quotes have a strict 10-minute validity expiry (`expiresAt`) and store an immutable `fareSnapshot` JSON.

### 3.3 Dispatch & Driver Allocation Engine
- **Requirement DISP-01**: Automated matching filter:
  - Driver status = `APPROVED`
  - Partner status = `APPROVED`
  - Vehicle status = `ACTIVE`
  - Vehicle category matches booking (`TWO_WHEELER`, `THREE_WHEELER`, `TATA_ACE`)
  - Driver status = `ONLINE` with heartbeat $\le 120$ seconds
  - Driver currently has NO active booking
  - Driver location falls within service zone radius
- **Requirement DISP-02**: Candidate Ranking Formula:
  $$\text{Score} = 0.60 \times (\text{Normalized ETA}) + 0.20 \times (\text{IdleTimeScore}) + 0.20 \times (\text{AvailabilityScore})$$
- **Requirement DISP-03**: Atomic assignment locking. When an offer is accepted, a database transaction checks `status == SEARCHING_DRIVER` and locks the assignment to prevent duplicate bookings.
- **Requirement DISP-04**: Timed dispatch offers (20-second timeout window). Auto-cascade to next ranked candidate if rejected or expired.
- **Requirement DISP-05**: Operations admin manual dispatch override for unallocated or edge-case orders.

### 3.4 Booking Lifecycle & State Machine
- Controlled states:
  `PENDING_PAYMENT` $\rightarrow$ `CONFIRMED` $\rightarrow$ `SEARCHING_DRIVER` $\rightarrow$ `ASSIGNED` $\rightarrow$ `DRIVER_ARRIVING` $\rightarrow$ `PICKED_UP` $\rightarrow$ `IN_TRANSIT` $\rightarrow$ `DELIVERED` $\rightarrow$ `COMPLETED`
  Terminal/Exception states: `CANCELLED`, `NO_DRIVER_FOUND`, `PAYMENT_FAILED`.
- Every transition appends an immutable record to `BookingStatusHistory` recording actor, timestamp, and optional reason.

### 3.5 Real-time Tracking & Telemetry
- Redis-backed ephemeral geospatial presence for online idle drivers.
- Driver location updates (5-15s intervals during active trips) streamed via WebSockets (Socket.IO).
- Low DB load: coordinates buffered and batch-flushed to `TrackingPoint` for persistent trip trails.
- Public recipient tracking via random high-entropy tracking token hash with restricted field visibility (no customer PII exposed).

### 3.6 Financial Ledger & Settlements
- Dual-entry style partner ledger (`PartnerLedgerEntry`):
  - `TRIP_EARNING`: Credit to partner
  - `PLATFORM_COMMISSION`: Debit (e.g. 15% platform fee)
  - `COD_COLLECTION`: Debit to driver/partner account (since driver holds collected cash)
  - `PAYOUT`: Settled bank transfer credit/debit
- Invoicing: GST compliant tax breakdown, automatic invoice number generation.

---

## 4. Non-Functional Requirements
1. **Performance**: Quote calculation $< 150\text{ms}$; Driver offer dispatch latency $< 500\text{ms}$.
2. **Reliability**: At-least-once notification and event processing with idempotent webhook handlers.
3. **Security**: OWASP API Top 10 compliance; Object-Level Authorization (BOLA prevention); hashed tracking tokens; private S3 documents with presigned URLs.
4. **Maintainability**: Modular monolith with decoupled domain modules sharing typed contracts.

