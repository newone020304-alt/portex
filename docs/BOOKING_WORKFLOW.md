# PORTEX — Booking Workflow, State Machine & Concurrency Control

## 1. Booking State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT : Quote created & Online payment selected
    [*] --> CONFIRMED : COD selected or payment authorized
    PENDING_PAYMENT --> CONFIRMED : Payment Captured
    PENDING_PAYMENT --> PAYMENT_FAILED : Payment Declined
    PENDING_PAYMENT --> CANCELLED : Customer cancelled

    CONFIRMED --> SEARCHING_DRIVER : Dispatch engine triggered
    CONFIRMED --> CANCELLED : Customer cancelled

    SEARCHING_DRIVER --> ASSIGNED : Driver accepts offer within 20s
    SEARCHING_DRIVER --> NO_DRIVER_FOUND : Max candidates exhausted / Timed out
    SEARCHING_DRIVER --> CANCELLED : Customer cancelled

    ASSIGNED --> DRIVER_ARRIVING : Driver en-route to pickup
    ASSIGNED --> SEARCHING_DRIVER : Driver cancelled / reassigned

    DRIVER_ARRIVING --> PICKED_UP : Goods loaded & Customer OTP verified
    DRIVER_ARRIVING --> SEARCHING_DRIVER : Driver emergency cancellation

    PICKED_UP --> IN_TRANSIT : Transit to destination started
    IN_TRANSIT --> DELIVERED : Arrived at destination & recipient signs/OTP
    DELIVERED --> COMPLETED : Cash collected (if COD) & Trip closed

    COMPLETED --> [*]
    CANCELLED --> [*]
    NO_DRIVER_FOUND --> [*]
    PAYMENT_FAILED --> [*]
```

---

## 2. Driver Allocation & Concurrency Race Condition Control
To avoid double-booking or two drivers simultaneously accepting the same order:

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant API as Bookings Service
    participant DB as PostgreSQL
    participant DE as Dispatch Engine
    actor D1 as Driver 1
    actor D2 as Driver 2

    C->>API: POST /bookings (Quote ID)
    API->>DB: INSERT Booking (status: SEARCHING_DRIVER)
    API->>DE: Trigger Dispatch(bookingId)
    DE->>DB: Query online drivers in proximity & filter eligibility
    DE->>D1: Send offer (20s countdown) via WebSocket
    Note over D1: If D1 rejects or times out, DE cascades to D2
    D1->>API: POST /drivers/offers/:assignmentId/accept
    
    rect rgb(240, 240, 255)
        Note over API,DB: ATOMIC TRANSACTION
        API->>DB: SELECT status FROM Booking WHERE id = :id FOR UPDATE
        API->>DB: Verify status == SEARCHING_DRIVER
        API->>DB: UPDATE Booking SET status = 'ASSIGNED'
        API->>DB: UPDATE Assignment SET status = 'ACCEPTED' WHERE id = :assignmentId
        API->>DB: UPDATE Assignment SET status = 'CANCELLED' WHERE bookingId = :id AND id != :assignmentId
    end

    API-->>D1: Success (Assignment Confirmed)
    API-->>C: WebSocket notify: 'driver.assigned'
```

---

## 3. Financial Settlement Flow
On trip status reaching `COMPLETED`:
1. Calculate Partner Earning:
   $$\text{PartnerEarning} = \text{TotalFare} - (\text{TotalFare} \times \text{CommissionRate})$$
2. Insert `PartnerLedgerEntry`:
   - `TRIP_EARNING`: Credit $\text{TotalFare}$
   - `PLATFORM_COMMISSION`: Debit $(\text{TotalFare} \times 15\%)$
   - If `PaymentMode == COD`: Debit $\text{TotalFare}$ from partner (driver holds cash).
3. If balance exceeds payout threshold, mark ready for bank settlement.

