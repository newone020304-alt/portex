# PORTEX Beta Readiness

## Changes in this pass

- Android Google sign-in uses Credential Manager; web sign-in remains on Google Identity Services.
- The API checks the Google ID token audience, subject, and verified email. A failed API verification no longer falls back to decoding an untrusted token in the browser.
- Android API requests require `NEXT_PUBLIC_API_URL`; web development still uses the local Next.js API proxy.
- Customer order history is filtered by the active profile email and local cached orders are cleared on sign-out or account changes.
- Route distance is requested by the map once. If routing providers are unavailable, the app returns a labelled-as-estimate straight-line approximation instead of retaining the previous route's distance.
- The customer page has title, description, canonical URL when configured, Open Graph metadata, basic software-application structured data, robots, and a sitemap. Driver and admin portals are noindex.
- Online payment selection and claims for automatic driver assignment and instant GST invoices were removed because those flows are not implemented in this customer app.

## Required before sharing a beta build

1. Copy `apps/web/.env.example` to the build environment and set the real customer URL, API URL, Google web client ID, and restricted public Mapbox token. Set `GOOGLE_CLIENT_ID` and `CORS_ORIGINS` on the API from `apps/api/.env.example`.
2. In Google Cloud Console, create an Android OAuth client for `com.portex.app` and register the SHA-1 certificate for the exact debug/release signing key. Play builds also need the Play App Signing SHA-1. Add tester accounts while the consent screen is in Testing.
3. The current API data store keeps bookings in a local JSON file and user records in process memory; the Prisma service is not wired into the feature services. Move bookings, users, and auth sessions to durable storage before depending on hosted instances or real customer history.
4. Protect booking, driver, admin, and customer-order APIs with verified sessions and role checks; add request validation and rate limits before opening the API beyond the beta group.
5. Mapbox provides the routed estimate when configured. The fallback OSRM and Nominatim public endpoints are best-effort development fallbacks and do not provide a Portex service guarantee.
6. The customer-facing page currently describes the Delhi NCR pilot. Keep SEO pages limited to service areas and routes that operations can actually serve; do not publish generated city/state landing pages for unserved routes.

## Free-for-dev shortlist

The linked directory is a useful discovery list, not a production architecture or a promise that a provider's limits will stay unchanged.

- **Beta APK delivery:** use Google Play closed testing for a persistent tester track. For a small one-off group, the directory lists services such as Diawi and InstallOnAir; check link expiry and installation limits before choosing one.
- **Crash monitoring:** evaluate a Sentry-compatible error tracker such as Bugsink for web/API errors, and a mobile crash service such as Embrace. Pick one tool after checking data retention, privacy terms, and Android SDK support.
- **Availability checks:** use a simple HTTP uptime monitor for the API health endpoint and customer site. Alerting will help catch an API deployment that looks healthy locally but cannot be reached by the Android build.
- **Web hosting:** the customer `out/` export can run on static hosting. The NestJS API and real-time gateway need a host that supports a long-running Node service and WebSockets; a free tier that sleeps or has ephemeral storage is only suitable after durable storage is externalized.
- **Analytics:** add privacy-conscious web and mobile event counts only after defining a small beta funnel (open app, route selected, vehicle selected, WhatsApp opened). Avoid session replay for addresses, phone numbers, or shipment details.

Check current provider terms and data-processing policies before selecting a service. The directory is community-maintained and its free-tier details can become stale.
