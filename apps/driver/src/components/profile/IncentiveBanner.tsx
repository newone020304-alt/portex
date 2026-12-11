import React from 'react';
import { ArrowRight } from 'lucide-react';

interface IncentiveBannerProps {
  onClick: () => void;
}

export function IncentiveBanner({ onClick }: IncentiveBannerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left rounded-xl p-4 bg-gradient-to-r from-primary-container to-secondary-container text-on-primary shadow-md hover:opacity-95 active:scale-[0.98] transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[15px] leading-[20px] font-semibold text-on-primary">
            Drive More, Earn More
          </h3>
          <p className="text-[13px] leading-[18px] text-on-primary-container mt-1">
            Check active incentives and bonuses
          </p>
        </div>
        <ArrowRight className="w-5 h-5 text-on-primary/90 shrink-0 mt-0.5" />
      </div>
    </button>
  );
}
