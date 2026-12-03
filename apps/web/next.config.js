/** @type {import('next').NextConfig} */
const isExport = process.env.NEXT_EXPORT?.trim() === 'true';

const nextConfig = {
  reactStrictMode: false,

  // When building for standalone Capacitor Android production packaging:
  // Next.js exports pure static HTML/CSS/JS directly to the 'out' directory.
  ...(isExport
    ? {
        output: 'export',
        images: {
          unoptimized: true,
        },
      }
    : {
        async headers() {
          return [
            {
              source: '/:path*',
              headers: [
                {
                  key: 'Cross-Origin-Opener-Policy',
                  value: 'same-origin-allow-popups',
                },
                {
                  key: 'Referrer-Policy',
                  value: 'no-referrer-when-downgrade',
                },
                {
                  key: 'Content-Security-Policy',
                  value: [
                    "default-src 'self'",
                    "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://accounts.google.com https://apis.google.com",
                    "frame-src 'self' https://accounts.google.com",
                    "worker-src 'self' blob:",
                    "child-src 'self' blob: https://accounts.google.com",
                    "connect-src 'self' http://localhost:4000 http://127.0.0.1:4000 ws://localhost:4000 ws://127.0.0.1:4000 https://accounts.google.com https://oauth2.googleapis.com https://*.mapbox.com https://events.mapbox.com https://api.mapbox.com https://router.project-osrm.org https://nominatim.openstreetmap.org https://*.tile.openstreetmap.org wss: ws:",
                    "img-src 'self' data: blob: https://*.googleusercontent.com https://*.mapbox.com https://*.openstreetmap.org",
                    "style-src 'self' 'unsafe-inline' https://accounts.google.com",
                    "font-src 'self' data:",
                  ].join('; '),
                },
              ],
            },
          ];
        },

        async redirects() {
          return [
            {
              source: '/customer',
              destination: '/',
              permanent: true,
            },
            {
              source: '/driver',
              destination: '/',
              permanent: false,
            },
            {
              source: '/partner',
              destination: '/',
              permanent: false,
            },
          ];
        },

        async rewrites() {
          const apiTarget = process.env.API_TARGET || 'http://localhost:4000';
          return [
            {
              source: '/api/v1/:path*',
              destination: `${apiTarget}/api/v1/:path*`,
            },
          ];
        },
      }),
};

module.exports = nextConfig;
