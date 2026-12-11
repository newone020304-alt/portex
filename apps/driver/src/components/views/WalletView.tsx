'use client';

import React from 'react';
import { Gift, Wallet, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import type { EarningsSummary } from '@/types/driver';

interface WalletViewProps {
  earnings: EarningsSummary | null;
  totalTrips: number;
  onBackHome: () => void;
}

export function WalletView({ earnings, totalTrips, onBackHome }: WalletViewProps) {
  const balance = Number(
    earnings?.netPayableBalance ?? earnings?.netPayableToPartner ?? 0,
  );
  const credits = Number(earnings?.totalCredits ?? 0);
  const debits = Number(earnings?.totalDebits ?? 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Wallet & Incentives"
        subtitle="Partner balance and active bonuses"
        onBackHome={onBackHome}
      />

      <div className="bg-surface-container-lowest rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[12px] font-medium text-on-surface-variant">
              Payable Balance
            </p>
            <p className="text-[28px] leading-[34px] font-bold text-on-surface tabular-nums mt-0.5">
              ₹{Math.round(balance).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary-fixed text-primary-container flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant/30 text-[13px]">
          <div>
            <span className="text-on-surface-variant block">Total Credits</span>
            <strong className="text-tertiary tabular-nums">
              +₹{Math.round(credits).toLocaleString('en-IN')}
            </strong>
          </div>
          <div>
            <span className="text-on-surface-variant block">Fees &amp; COD</span>
            <strong className="text-on-surface tabular-nums">
              -₹{Math.round(debits).toLocaleString('en-IN')}
            </strong>
          </div>
        </div>
      </div>

      <section className="space-y-2.5" aria-label="Active driver incentives">
        <h2 className="text-[16px] font-semibold text-on-surface">
          Active Incentives
        </h2>

        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-2.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-fixed text-primary-container flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-on-surface">
                Delhi NCR Peak Hour Bonus
              </p>
              <p className="text-[13px] text-on-surface-variant mt-0.5">
                Complete 8 trips between 9:00 AM and 8:00 PM to unlock an extra ₹350 payout.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between text-[12px] pt-1">
            <span className="font-semibold text-primary-container tabular-nums">
              {Math.min(totalTrips, 8)} / 8 trips tracked
            </span>
            {totalTrips >= 8 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-tertiary">
                <CheckCircle2 className="w-3.5 h-3.5" /> Qualified
              </span>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
