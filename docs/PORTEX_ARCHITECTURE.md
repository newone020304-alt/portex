# PORTEX — Architecture & Component Boundaries

## 1. System Context & Overview
PORTEX is built as a **Modular Monolith** in TypeScript, adhering to hexagonal / clean architecture principles. It decouples domain business logic from protocol adapters (HTTP REST, WebSockets, BullMQ background jobs, Prisma DB access).

```mermaid
graph TD
    subgraph Clients ["Client Applications"]
        CustomerWeb["Customer Web App\n(Next.js + Tailwind + Leaflet)"]
        DriverApp["Driver Portal / App\n(Responsive Next.js + Socket.IO)"]
        AdminDashboard["Operations Admin Portal\n(Next.js + Dispatch Control)"]
    end

    subgraph API Gateway / Edge
        ALB["Application Gateway / Reverse Proxy"]
        WS["WebSocket Server (Socket.IO /tracking)"]
    end

    subgraph NestJS Modular Monolith ["NestJS Backend Monolith (apps/api)"]
        AuthM["AuthModule (JWT / OTP / RBAC)"]
        UsersM["UsersModule & Profiles"]
        PartnersM["PartnersModule (KYC & Fleet)"]
        DriversM["DriversModule (Status & Docs)"]
        VehiclesM["VehiclesModule (2W/3W/Tata Ace)"]
        LocationsM["LocationsModule (PostGIS & Geo)"]
        PricingM["PricingModule (Rule Engine)"]
        BookingsM["BookingsModule (State Machine)"]
        DispatchM["DispatchModule (Atomic Allocation)"]
        PaymentsM["PaymentsModule (Mock/COD/Razorpay ready)"]
        TrackingM["TrackingModule (Telemetry & Gateway)"]
        LedgerM["Settlements & Invoices Module"]
    end

    subgraph Persistence & Infrastructure
        PG[("PostgreSQL + PostGIS\n(Persistent Source of Truth)")]
        RedisCache[("Redis / In-Memory Store\n(Driver Presence & Geo Hashing)")]
        BullMQ[("BullMQ Background Queues\n(Async Jobs & Expiries)")]
    end

    CustomerWeb --> ALB
    DriverApp --> ALB
    AdminDashboard --> ALB
    DriverApp --> WS
    CustomerWeb --> WS

    ALB --> NestJS
    WS --> TrackingM
    NestJS --> PG
    NestJS --> RedisCache
    NestJS --> BullMQ
```

---

## 2. Component Boundaries & Responsibilities

| Module | Core Responsibility | Key Invariants |
|---|---|---|
| `AuthModule` | Mobile OTP, JWT access/refresh tokens, RBAC guards. | No unauthenticated mutations; tokens expire in 15m. |
| `PricingModule` | City/zone fare calculation with versioned rules. | Deterministic quotes; 10m quote TTL; server-authoritative. |
| `BookingsModule` | Core order entity lifecycle and status transitions. | Status changes must append to `BookingStatusHistory`. |
| `DispatchModule` | Driver candidate search, ranking, 20s offer delivery, atomic acceptance. | Strict DB transactional lock prevents race condition double-booking. |
| `TrackingModule` | Ephemeral live driver GPS telemetry and WebSocket broadcast. | Writes to Redis/memory first; only sampled points saved to DB. |
| `SettlementsModule` | Partner ledger accounting (earnings, COD debits, commissions). | Double-entry invariant: credits and debits always reconcile. |
| `AdminModule` | City metrics, driver approvals, manual dispatch overrides. | Full audit logging of all admin actions. |

---

## 3. Communication Patterns

### Synchronous (REST)
- Customer quote generation (`POST /api/v1/quotes`)
- Booking creation (`POST /api/v1/bookings`)
- Driver offer accept/reject (`POST /api/v1/drivers/offers/:id/accept`)
- Admin actions and profile management

### Asynchronous & Real-time (WebSockets + Event Bus)
- **Driver Telemetry**: Driver transmits `driver:location:update` $\rightarrow$ WebSocket Gateway updates presence $\rightarrow$ broadcasts `driver.location` to booking room.
- **Offer Notifications**: Dispatch engine broadcasts `driver.offer` with 20s countdown to driver's room.
- **Booking Progress**: Status updates stream to customer (`driver.assigned`, `booking.status.updated`).

