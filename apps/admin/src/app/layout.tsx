import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'PORTEX — Central Operations & Dispatch Desk',
  description: 'Independent Operations Admin Application for Fleet & Dispatch Control',
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F1F3F7] text-[#0B0F19] selection:bg-[#FF5500] selection:text-white flex flex-col justify-between">
        {/* Ops Admin Top Bar */}
        <header className="sticky top-0 z-50 bg-[#0B0F19] text-white border-b border-slate-800 shadow-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#FF5500] to-[#FFA033] flex items-center justify-center text-white shadow-glow-orange font-bold text-sm">
                PX
              </div>
              <div>
                <span className="font-black text-sm tracking-tight uppercase text-white block leading-none">
                  PORTEX CENTRAL DISPATCH
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  Delhi NCR Operations Hub · Port 3001
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800/60 font-semibold text-[11px]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Auto-refresh · 8 sec
              </span>
              <span className="text-slate-500 hidden sm:inline">|</span>
              <span className="font-mono text-slate-400 hidden sm:inline">Role: Central Dispatcher</span>
            </div>
          </div>
        </header>

        {/* Admin Content */}
        <div className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          {children}
        </div>

        {/* Footer */}
        <footer className="w-full py-4 text-center text-xs text-slate-500 border-t border-slate-200/80 bg-white/50 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>PORTEX Operations Command Desk · Standalone Administrative Application</span>
            <span className="text-[11px] font-mono text-slate-600">API endpoint set by deployment</span>
          </div>
        </footer>
      </body>
    </html>
  );
}

