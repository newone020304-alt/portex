# Portex Google Sign-In Setup

The customer web portal uses Google Identity Services. The Android app uses the native Google Credential Manager through `@capgo/capacitor-social-login`; Google OAuth must not run inside the Capacitor WebView.

## Google Cloud Console

Create or confirm these OAuth clients in the same Google Cloud project:

1. **Web application client**: used by `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and by the API to verify ID-token audience. Add the production web origin and local development origin to Authorized JavaScript origins.
2. **Android client**: use package name `com.portex.app` and the SHA-1 certificate fingerprint for every signing key used for builds. Create separate entries for debug, local release, and Google Play App Signing certificates when applicable.

The Android app uses the **web client ID** as the plugin's `webClientId`. Do not use the Android client ID in that setting. There is no Android redirect URI to register for Credential Manager sign-in.

If the consent screen is in Testing mode, add each tester's Google account as a test user. Ensure the OAuth app audience is External if customers use personal Google accounts.

## Build configuration

Set these values before building the customer app:

```dotenv
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<Google web client ID>
NEXT_PUBLIC_API_URL=https://<deployed-api-host>/api/v1
```

Set the same web client ID on the API as `GOOGLE_CLIENT_ID`. Native Android builds also require an Android OAuth client matching `com.portex.app` and the build's signing SHA-1.

Build and sync the Android app from `apps/web`:

```powershell
npm run cap:build
```

For a local signed build, run `gradlew signingReport` from `apps/web/android` and register the SHA-1 shown for that variant. For a Play Store build, also register the Play App Signing SHA-1 from Play Console.

## Sign-in flow

- Web: Google Identity Services returns an ID token to the customer app.
- Android: Credential Manager returns an ID token directly to the customer app.
- Both send the ID token to `POST /api/v1/auth/google`; the API verifies it with Google and checks the expected audience and verified email before creating the local profile.

The Android app can save bookings locally without an API URL, but sign-in and server order sync require `NEXT_PUBLIC_API_URL` at build time.
