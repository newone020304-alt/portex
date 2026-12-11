'use client';

import React from 'react';
import { IndianRupee, TrendingUp, Percent } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import type { DriverProfile, EarningsSummary } from '@/types/driver';

interface EarningsViewProps {
  driver: DriverProfile;
  earnings: EarningsSummary | null;
  onBackHome: () => void;
}

export function EarningsView({ driver, earnings, onBackHome }: EarningsViewProps) {
  const grossCredits = Number(earnings?.totalCredits ?? 0);
  const commissionRate = Number(earnings?.commissionRate ?? 15);
  const netPayable = Number(
    earnings?.netPayableToPartner ?? earnings?.netPayableBalance ?? 0,
  );
  const tripsCompleted = Number(earnings?.completedBookings ?? driver.totalTrips ?? 0);
  const entries = earnings?.entries ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Earnings & Payouts"
        subtitle="85% driver share · Direct settlement ledger"
        onBackHome={onBackHome}
      />

      <div className="rounded-xl p-5 bg-gradient-to-r from-primary-container to-secondary-container text-on-primary shadow-md">
        <p className="text-[12px] font-medium text-on-primary-container">
          Net Partner Earnings
        </p>
        <p className="text-[28px] leading-[34px] font-bold tabular-nums mt-1">
          ₹{Math.round(netPayable).toLocaleString('en-IN')}
        </p>
        <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-white/20 text-[12px]">
          <div>
            <span className="text-on-primary-container block">Gross Trip Credits</span>
            <strong className="text-[15px] tabular-nums">
              ₹{Math.round(grossCredits).toLocaleString('en-IN')}
            </strong>
          </div>
          <div>
            <span className="text-on-primary-container block">Trips Completed</span>
            <strong className="text-[15px] tabular-nums">{tripsCompleted}</strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm">
          <div className="w-9 h-9 rounded-lg bg-primary-fixed text-primary-container flex items-center justify-center mb-2">
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-[12px] text-on-surface-variant">Partner Share</p>
          <p className="text-[18px] font-bold text-on-surface tabular-nums">
            {100 - commissionRate}%
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm">
          <div className="w-9 h-9 rounded-lg bg-primary-fixed text-primary-container flex items-center justify-center mb-2">
            <Percent className="w-4 h-4" />
          </div>
          <p className="text-[12px] text-on-surface-variant">Platform Fee</p>
          <p className="text-[18px] font-bold text-on-surface tabular-nums">
            {commissionRate}%
          </p>
        </div>
      </div>

      <section className="space-y-2.5" aria-label="Settlement entries">
        <h2 className="text-[16px] font-semibold text-on-surface">
          Recent Ledger Activity
        </h2>
        {entries.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-xl p-5 shadow-sm text-center text-[13px] text-on-surface-variant">
            No settlement entries recorded yet. Complete a trip to view earnings.
          </div>
        ) : (
          entries.slice(0, 10).map((entry) => (
            <div
              key={entry.id}
              className="bg-surface-container-lowest rounded-xl p-3.5 shadow-sm flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    entry.direction === 'CREDIT'
                      ? 'bg-tertiary-fixed/45 text-tertiary'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  <IndianRupee className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-on-surface truncate">
                    {entry.reference}
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    {entry.type.replace(/_/g, ' ')}
                  </p>
                </div>
              </div>
              <span
                className={`text-[14px] font-bold tabular-nums shrink-0 ${
                  entry.direction === 'CREDIT' ? 'text-tertiary' : 'text-on-surface-variant'
                }`}
              >
                {entry.direction === 'CREDIT' ? '+' : '-'}₹
                {Math.round(Number(entry.amount)).toLocaleString('en-IN')}
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
