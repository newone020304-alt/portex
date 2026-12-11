import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Portex Driver Portal — Home Dashboard',
    template: '%s | Portex Driver Portal',
  },
  description:
    'Mobile-first Portex Driver Partner Portal for managing online availability, ride and logistics requests, OTP verification, and daily earnings.',
  applicationName: 'Portex Driver Portal',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Portex Driver',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#5147d9',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light">
      <body className="min-h-screen bg-background text-on-surface font-sans antialiased selection:bg-primary-fixed selection:text-primary-container">
        {children}
      </body>
    </html>
  );
}
