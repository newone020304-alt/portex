import React from 'react';
import { Star } from 'lucide-react';

interface DriverStatsProps {
  tripsCount: number;
  earningsAmount: number;
  rating: number;
  onPressTrips?: () => void;
  onPressEarnings?: () => void;
  onPressRating?: () => void;
}

export function DriverStats({
  tripsCount,
  earningsAmount,
  rating,
  onPressTrips,
  onPressEarnings,
  onPressRating,
}: DriverStatsProps) {
  const paddedTrips = String(tripsCount).padStart(2, '0');
  const formattedEarnings = Math.round(earningsAmount).toLocaleString('en-IN');

  return (
    <section aria-label="Today's Performance" className="grid grid-cols-3 gap-3">
      <button
        type="button"
        onClick={onPressTrips}
        className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-1.5 text-left active:scale-95 transition-all duration-200"
      >
        <span className="text-[22px] leading-[28px] font-bold tracking-[-0.01em] text-primary-container tabular-nums">
          {paddedTrips}
        </span>
        <span className="text-[11px] leading-[14px] font-medium text-on-surface-variant">
          Today&apos;s Trips
        </span>
      </button>

      <button
        type="button"
        onClick={onPressEarnings}
        className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-1.5 text-left active:scale-95 transition-all duration-200"
      >
        <span className="text-[22px] leading-[28px] font-bold tracking-[-0.01em] text-on-surface tabular-nums">
          ₹{formattedEarnings}
        </span>
        <span className="text-[11px] leading-[14px] font-medium text-on-surface-variant">
          Today&apos;s Earnings
        </span>
      </button>

      <button
        type="button"
        onClick={onPressRating}
        className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-1.5 text-left active:scale-95 transition-all duration-200"
      >
        <div className="flex items-center gap-1">
          <span className="text-[22px] leading-[28px] font-bold tracking-[-0.01em] text-on-surface tabular-nums">
            {Number(rating || 4.8).toFixed(1)}
          </span>
          <Star className="w-[18px] h-[18px] text-primary-container fill-primary-container" />
        </div>
        <span className="text-[11px] leading-[14px] font-medium text-on-surface-variant">
          Rating
        </span>
      </button>
    </section>
  );
}
