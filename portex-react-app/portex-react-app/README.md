# Portex React booking homepage

A responsive React + Vite front-end for Portex, a passenger ride and logistics booking experience.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

## Production build

```bash
npm run build
npm run preview
```

## Optional code-quality scan

The linked `scanaislop/aislop` project is a deterministic code-quality scanner. Its README describes checks for dead code, duplication, swallowed errors, hidden fallbacks, unsafe casts, and related code-quality issues. To scan this app:

```bash
npm run scan
```

This command downloads/runs the current `aislop` CLI through `npx`; it requires an internet connection.

## What is interactive

- Four service modes: Ride, In-city Logistics, Outstation, and Outstation Logistics.
- Vehicle catalogue changes with the selected service.
- Pickup and drop inputs, swap action, and optional additional stop.
- Draggable map pins and map-tap drop positioning on a stylized Delhi NCR route map.
- Outstation date/time selection with a minimum date of today.
- Vehicle selection, booking-detail validation, and an on-page booking summary notice.
- Orders, account, business information panels, and light/dark theme toggle.

## Notes

- This is a front-end prototype. Booking submission, live driver matching, geocoding, routing, fare calculation, payments, Google sign-in, and persistent order history require backend/API integration.
- The map is a stylized interactive route preview, not a live navigable or geocoded map. The UI labels it as an illustrative preview rather than presenting invented map data as live navigation.
- Dispatch timing and the PORTEX20 promotion are sample UI content based on the supplied visual direction. Replace them with verified operational and campaign data before launch.
- Fare copy is intentionally indicative only; no transport tariffs are hard-coded.
