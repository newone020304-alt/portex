import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PORTEX Driver Partner — Delhi NCR Operations',
  description: 'Official Portex Driver Partner Terminal & Live Ride Dispatch',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#F1F3F7] min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
