'use client';

import React, { useEffect } from 'react';
import {
  Home,
  Car,
  Banknote,
  CalendarDays,
  Truck,
  ShieldCheck,
  Star,
  HelpCircle,
  LogOut,
  X,
} from 'lucide-react';
import { PortexBrandMark } from '@/components/common/PortexBrandMark';
import { DriverProfileCard } from '@/components/profile/DriverProfileCard';
import { IncentiveBanner } from '@/components/profile/IncentiveBanner';
import type { DriverProfile, PortalView } from '@/types/driver';

interface NavigationDrawerProps {
  isOpen: boolean;
  driver: DriverProfile;
  activeView: PortalView;
  onClose: () => void;
  onNavigate: (view: PortalView) => void;
  onLogout: () => void;
}

const MENU_ITEMS: Array<{
  id: PortalView;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'trips', label: 'My Trips', icon: Car },
  { id: 'earnings', label: 'Earnings & Payouts', icon: Banknote },
  { id: 'availability', label: 'Availability & Schedule', icon: CalendarDays },
  { id: 'vehicle', label: 'My Vehicle', icon: Truck },
  { id: 'documents', label: 'Documents & Verification', icon: ShieldCheck },
  { id: 'ratings', label: 'Ratings & Reviews', icon: Star },
  { id: 'support', label: 'Help & Support', icon: HelpCircle },
];

export function NavigationDrawer({
  isOpen,
  driver,
  activeView,
  onClose,
  onNavigate,
  onLogout,
}: NavigationDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelect = (view: PortalView) => {
    onNavigate(view);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Driver Navigation Drawer"
    >
      {/* Dark Translucent Backdrop */}
      <button
        type="button"
        aria-label="Close navigation drawer"
        onClick={onClose}
        className="fixed inset-0 bg-on-background/45 backdrop-blur-[2px]"
      />

      {/* Slide-in Navigation Drawer Panel (~88% width) */}
      <aside className="relative z-10 h-full w-[88%] max-w-[360px] bg-surface-container-lowest rounded-l-xl shadow-2xl flex flex-col justify-between overflow-y-auto">
        <div className="p-4 space-y-5">
          {/* 1. DrawerHeader */}
          <div className="flex items-center justify-between">
            <PortexBrandMark titleClassName="text-on-surface" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation drawer"
              className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface active:scale-95 transition-all duration-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 2. DriverProfileCard + VerificationBadge */}
          <DriverProfileCard driver={driver} onPress={() => handleSelect('vehicle')} />

          {/* 3. DrawerNavigation */}
          <div>
            <p className="text-[12px] leading-[16px] font-medium text-on-surface-variant px-3 mb-2">
              Navigation Menu
            </p>
            <nav aria-label="Main Menu" className="space-y-1">
              {MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-left active:scale-[0.98] transition-all duration-200 ${
                      isActive
                        ? 'bg-primary-fixed text-primary-container font-semibold'
                        : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                    }`}
                  >
                    <Icon
                      className="w-[21px] h-[21px] shrink-0"
                      strokeWidth={isActive ? 2.2 : 1.8}
                    />
                    <span className="text-[14px] leading-[20px] truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* 4. IncentiveBanner */}
          <IncentiveBanner onClick={() => handleSelect('wallet')} />
        </div>

        {/* 5. LogoutButton */}
        <div className="p-4 pt-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-surface-container-low text-error hover:bg-error-container/40 active:scale-[0.98] transition-all duration-200 text-[15px] font-semibold"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
