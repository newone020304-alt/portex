import React from 'react';
import { Bell } from 'lucide-react';
import { PortexBrandMark } from '@/components/common/PortexBrandMark';
import { DriverAvatar } from '@/components/common/DriverAvatar';
import type { DriverProfile } from '@/types/driver';

interface DriverHeaderProps {
  driver: DriverProfile;
  hasNotification: boolean;
  onBellClick: () => void;
  onAvatarClick: () => void;
}

export function DriverHeader({
  driver,
  hasNotification,
  onBellClick,
  onAvatarClick,
}: DriverHeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-surface-container-lowest shadow-sm">
      <div className="flex justify-between items-center w-full px-5 py-3 max-w-md mx-auto">
        <PortexBrandMark />

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBellClick}
            aria-label="Notifications"
            className="relative w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all duration-200"
          >
            <Bell className="w-[20px] h-[20px]" />
            {hasNotification ? (
              <span
                className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-error ring-2 ring-surface-container-lowest"
                aria-hidden="true"
              />
            ) : null}
          </button>

          <button
            type="button"
            onClick={onAvatarClick}
            aria-label="Driver profile avatar"
            className="rounded-full active:scale-95 transition-all duration-200"
          >
            <DriverAvatar name={driver.name} photoUrl={driver.profilePhotoUrl} />
          </button>
        </div>
      </div>
    </header>
  );
}
