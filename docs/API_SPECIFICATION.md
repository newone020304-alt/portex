# PORTEX — API Specification & Endpoint Contracts
**Base URL:** `/api/v1`

---

## 1. Authentication Endpoints (`/auth`)

### `POST /auth/otp/request`
- **Body**: `{ "phone": "+919876543210", "role": "CUSTOMER" | "DRIVER" }`
- **Response**: `{ "success": true, "message": "OTP sent successfully", "debugOtp": "123456" }`

### `POST /auth/otp/verify`
- **Body**: `{ "phone": "+919876543210", "otp": "123456", "name"?: "Aditya" }`
- **Response**:
  ```json
  {
    "accessToken": "jwt.token...",
    "refreshToken": "jwt.refresh...",
    "user": {
      "id": "uuid",
      "phone": "+919876543210",
      "name": "Aditya",
      "role": "CUSTOMER"
    }
  }
  ```

---

## 2. Customer & Pricing Endpoints (`/quotes`, `/bookings`)

### `POST /quotes`
Calculate reproducible fare quotes across vehicle types.
- **Body**:
  ```json
  {
    "cityId": "uuid",
    "pickupAddress": "Indiranagar 100ft Rd, Bengaluru",
    "dropAddress": "Koramangala 4th Block, Bengaluru",
    "pickupLat": 12.9716,
    "pickupLng": 77.5946,
    "dropLat": 12.9352,
    "dropLng": 77.6245
  }
  ```
- **Response**: Array of quotes for `TWO_WHEELER`, `THREE_WHEELER`, `TATA_ACE` with breakdown:
  ```json
  [
    {
      "quoteId": "uuid",
      "vehicleType": "TATA_ACE",
      "distanceKm": 6.8,
      "durationMinutes": 24,
      "fareBreakdown": {
        "baseFare": 250,
        "distanceCharge": 96,
        "loadingFee": 50,
        "platformFee": 20,
        "tax": 20.8,
        "total": 436.8
      },
      "totalAmount": 436.8,
      "expiresAt": "2026-11-11T11:00:00.000Z"
    }
  ]
  ```

### `POST /bookings`
- **Body**:
  ```json
  {
    "quoteId": "uuid",
    "goodsDescription": "Furniture & Electronics Boxes",
    "goodsWeightKg": 180,
    "paymentMode": "COD" | "ONLINE"
  }
  ```
- **Response**: Booking record with status `CONFIRMED` / `SEARCHING_DRIVER`.

### `GET /bookings/:id`
- Returns full booking object, assigned driver profile, vehicle details, current trip status, and coordinates.

---

## 3. Driver Endpoints (`/drivers`)

### `PATCH /drivers/availability`
- **Body**: `{ "isOnline": true, "latitude": 12.9716, "longitude": 77.5946 }`
- **Response**: `{ "status": "ONLINE", "updatedAt": "..." }`

### `GET /drivers/offers`
- Pending booking offers awaiting acceptance.

### `POST /drivers/offers/:assignmentId/accept`
- Atomically accepts assignment within 20s window.

### `POST /drivers/trips/:bookingId/status`
- **Body**: `{ "status": "DRIVER_ARRIVING" | "PICKED_UP" | "IN_TRANSIT" | "DELIVERED" | "COMPLETED", "otp"?: "4321" }`
- Updates booking state machine.

### `POST /drivers/trips/:bookingId/location`
- Streams GPS coordinates during active trip.

---

## 4. Admin Endpoints (`/admin`)
- `GET /admin/dashboard`: Metrics, active drivers, unassigned bookings.
- `POST /admin/dispatch/:bookingId/assign`: Manual driver assignment fallback.
- `GET /admin/ledger`: Partner commission balance and financial transactions.

