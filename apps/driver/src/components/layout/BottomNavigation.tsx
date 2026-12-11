import React from 'react';
import { Home, Car, Banknote, Wallet, Menu } from 'lucide-react';
import type { PortalTab, PortalView } from '@/types/driver';

interface BottomNavigationProps {
  activeView: PortalView;
  hasActiveTripOrOffer: boolean;
  onSelectTab: (tab: PortalTab) => void;
  onOpenDrawer: () => void;
}

const NAV_ITEMS: Array<{
  id: PortalTab;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'trips', label: 'Trips', icon: Car },
  { id: 'earnings', label: 'Earnings', icon: Banknote },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

export function BottomNavigation({
  activeView,
  hasActiveTripOrOffer,
  onSelectTab,
  onOpenDrawer,
}: BottomNavigationProps) {
  return (
    <nav
      aria-label="Primary Navigation"
      className="bg-surface-container-lowest shadow-lg fixed bottom-0 left-0 w-full z-40 border-t border-outline-variant/20"
    >
      <div className="flex justify-around items-center h-20 px-2 max-w-md mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          const showDot = item.id === 'trips' && hasActiveTripOrOffer;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center rounded-xl px-3 py-1.5 active:scale-95 transition-all duration-200 ${
                isActive
                  ? 'bg-primary-fixed text-primary-container font-semibold'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <span className="relative">
                <Icon className="w-6 h-6" strokeWidth={isActive ? 2.2 : 1.8} />
                {showDot ? (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-error" />
                ) : null}
              </span>
              <span className="text-[11px] leading-[14px] font-medium mt-0.5">
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="More navigation menu"
          className="flex flex-col items-center justify-center text-on-surface-variant px-3 py-1.5 hover:bg-surface-container hover:text-on-surface rounded-xl active:scale-95 transition-all duration-200"
        >
          <Menu className="w-6 h-6" strokeWidth={1.8} />
          <span className="text-[11px] leading-[14px] font-medium mt-0.5">More</span>
        </button>
      </div>
    </nav>
  );
}
