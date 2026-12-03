import 'mapbox-gl/dist/mapbox-gl.css';
import './globals.css';
import '../customer-ui/styles.css';
import type { Metadata } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: 'PORTEX — Local & Intercity Goods Transport in Delhi NCR',
  description:
    'Request local and intercity goods transport across Delhi NCR with route estimates and vehicle options for parcels, stock, and bulky shipments.',
  applicationName: 'PORTEX Customer',
  keywords: [
    'goods transport Delhi NCR',
    'mini truck booking Delhi',
    'local goods delivery',
    'intercity freight booking',
    'cargo pickup service',
  ],
  alternates: siteUrl ? { canonical: '/' } : undefined,
  openGraph: {
    type: 'website',
    title: 'PORTEX — Local & Intercity Goods Transport in Delhi NCR',
    description:
      'Choose a vehicle for local and intercity freight, review the route estimate, and submit a shipment request.',
    siteName: 'PORTEX',
  },
  twitter: {
    card: 'summary',
    title: 'PORTEX — Local & Intercity Goods Transport in Delhi NCR',
    description:
      'Choose a vehicle for local and intercity freight and submit a shipment request.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'PORTEX Customer',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, Android',
    description: metadata.description,
  };

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f4f6fb] text-[#14172a] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {children}
      </body>
    </html>
  );
}
