/** @type {import('next').NextConfig} */
const isExport = process.env.NEXT_EXPORT?.trim() === 'true';

const nextConfig = {
  reactStrictMode: true,
  ...(isExport
    ? {
        output: 'export',
        images: {
          unoptimized: true,
        },
      }
    : {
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
