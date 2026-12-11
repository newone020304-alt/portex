import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PORTEX Driver Portal',
    short_name: 'Portex Driver',
    description: 'Manage driver availability, incoming ride and logistics offers, and trip earnings.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F5F5FC',
    theme_color: '#5147D9',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
