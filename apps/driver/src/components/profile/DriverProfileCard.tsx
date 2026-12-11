import React from 'react';
import { DriverAvatar } from '@/components/common/DriverAvatar';
import { formatDriverCode } from '@/config/services';
import { VerificationBadge } from './VerificationBadge';
import type { DriverProfile } from '@/types/driver';

interface DriverProfileCardProps {
  driver: DriverProfile;
  onPress: () => void;
}

export function DriverProfileCard({ driver, onPress }: DriverProfileCardProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="w-full bg-surface-container-low rounded-xl p-3.5 flex items-center gap-3.5 text-left hover:bg-surface-container active:scale-[0.98] transition-all duration-200"
    >
      <DriverAvatar
        name={driver.name}
        photoUrl={driver.profilePhotoUrl}
        sizeClass="w-12 h-12"
        ringClass="ring-2 ring-surface-container-lowest shadow-sm"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-[16px] leading-[22px] font-semibold text-on-surface truncate">
            {driver.name}
          </h2>
          <VerificationBadge status={driver.status} />
        </div>
        <p className="text-[13px] leading-[18px] text-on-surface-variant mt-0.5 tabular-nums">
          Driver ID: {formatDriverCode(driver.id)}
        </p>
      </div>
    </button>
  );
}
