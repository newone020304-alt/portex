import './globals.css';
import '../customer-ui/styles.css';
import type { Metadata } from 'next';
import { getSiteUrl, serializeJsonLd } from '../lib/site';

const siteUrl = getSiteUrl();
const siteDescription =
  'Compare vehicle options and route estimates for local and intercity goods transport across Delhi NCR.';

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: {
    default: 'Portex | Local and Intercity Goods Transport in Delhi NCR',
    template: '%s | Portex',
  },
  description: siteDescription,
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
    title: 'Portex | Local and Intercity Goods Transport in Delhi NCR',
    description:
      'Choose a vehicle for local and intercity freight, review the route estimate, and submit a shipment request.',
    siteName: 'PORTEX',
    locale: 'en_IN',
    images: siteUrl ? [{ url: '/portex-social-card.svg', width: 1200, height: 630, alt: 'Portex local and intercity goods transport' }] : undefined,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Portex | Local and Intercity Goods Transport in Delhi NCR',
    description: siteDescription,
    images: siteUrl ? ['/portex-social-card.svg'] : undefined,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const rootUrl = siteUrl?.toString();
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': rootUrl ? `${rootUrl}#organization` : undefined,
        name: 'Portex',
        url: rootUrl,
        logo: rootUrl ? `${rootUrl}icon.svg` : undefined,
      },
      {
        '@type': 'WebSite',
        '@id': rootUrl ? `${rootUrl}#website` : undefined,
        name: 'Portex',
        url: rootUrl,
        inLanguage: 'en-IN',
        publisher: rootUrl ? { '@id': `${rootUrl}#organization` } : undefined,
      },
      {
        '@type': 'SoftwareApplication',
        name: 'Portex',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web, Android',
        description: siteDescription,
        url: rootUrl,
      },
    ],
  };

  return (
    <html lang="en-IN">
      <body className="min-h-screen bg-[#f4f6fb] text-[#14172a] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
        {children}
      </body>
    </html>
  );
}
