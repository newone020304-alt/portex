'use client';

import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Navigation } from 'lucide-react';
import type { BookingSummary } from '@/types/driver';

interface ActiveTripControlsProps {
  trip: BookingSummary;
  isUpdating: boolean;
  compact?: boolean;
  onAdvanceStage: (nextStatus: string, otp?: string) => Promise<unknown>;
  onClearCompleted: () => void;
}

export function ActiveTripControls({
  trip,
  isUpdating,
  compact = false,
  onAdvanceStage,
  onClearCompleted,
}: ActiveTripControlsProps) {
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');

  const handleOtpSubmit = async (targetStatus: string) => {
    const clean = otpInput.trim();
    if (clean.length < 4) {
      setOtpError('Enter the 4-digit OTP shared by customer');
      return;
    }
    setOtpError('');
    try {
      await onAdvanceStage(targetStatus, clean);
      setOtpInput('');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'OTP verification failed');
    }
  };

  if (trip.status === 'ASSIGNED') {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => void onAdvanceStage('DRIVER_ARRIVING')}
        className="w-full h-12 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-on-primary text-[14px] font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all disabled:opacity-60"
      >
        <Navigation className="w-4 h-4" />
        <span>{isUpdating ? 'Updating…' : 'Mark Arrived at Pickup'}</span>
      </button>
    );
  }

  if (trip.status === 'PICKED_UP') {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => void onAdvanceStage('IN_TRANSIT')}
        className="w-full h-12 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-on-primary text-[14px] font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all disabled:opacity-60"
      >
        <span>{isUpdating ? 'Updating…' : 'Start Transit to Drop'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    );
  }

  if (trip.status === 'DRIVER_ARRIVING' && !trip.pickupOtp) {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => void onAdvanceStage('PICKED_UP')}
        className="w-full h-12 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-on-primary text-[14px] font-semibold shadow-sm disabled:opacity-60"
      >
        {isUpdating ? 'Updating…' : 'Confirm Pickup'}
      </button>
    );
  }

  if (trip.status === 'IN_TRANSIT' && !trip.deliveryOtp) {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => void onAdvanceStage('DELIVERED')}
        className="w-full h-12 rounded-xl bg-tertiary-container text-on-tertiary text-[14px] font-semibold shadow-sm disabled:opacity-60"
      >
        {isUpdating ? 'Updating…' : 'Confirm Delivery'}
      </button>
    );
  }

  if (trip.status === 'DRIVER_ARRIVING' || trip.status === 'IN_TRANSIT') {
    const isPickup = trip.status === 'DRIVER_ARRIVING';
    return (
      <div className="space-y-2">
        <div className={compact ? 'flex gap-2' : 'space-y-2.5'}>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={otpInput}
            onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
            placeholder={isPickup ? 'Pickup OTP' : 'Delivery OTP'}
            aria-label={isPickup ? '4-digit Pickup OTP' : '4-digit Delivery OTP'}
            className={`${
              compact ? 'w-32 text-[14px]' : 'w-full text-[18px]'
            } h-12 px-3 rounded-xl border border-outline-variant bg-surface-container-low text-center font-bold tracking-[0.25em] text-on-surface focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none tabular-nums`}
          />
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => void handleOtpSubmit(isPickup ? 'PICKED_UP' : 'DELIVERED')}
            className={`${
              compact ? 'flex-1' : 'w-full'
            } h-12 rounded-xl text-[14px] font-semibold shadow-sm active:scale-95 transition-all disabled:opacity-60 ${
              isPickup
                ? 'bg-gradient-to-r from-primary-container to-secondary-container text-on-primary'
                : 'bg-tertiary-container text-on-tertiary'
            }`}
          >
            {isUpdating
              ? 'Verifying…'
              : isPickup
                ? 'Verify Pickup OTP'
                : 'Complete Delivery'}
          </button>
        </div>
        {otpError ? (
          <p role="alert" className="text-[12px] font-medium text-error">
            {otpError}
          </p>
        ) : null}
      </div>
    );
  }

  if (trip.status === 'DELIVERED' || trip.status === 'COMPLETED') {
    const amount = Number(trip.totalAmount || trip.fare || 0).toLocaleString('en-IN');
    return (
      <div className="p-3.5 rounded-xl bg-tertiary-fixed/40 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-tertiary">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Settled ₹{amount}
        </span>
        <button
          type="button"
          onClick={onClearCompleted}
          className="px-4 h-9 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold active:scale-95 transition-all"
        >
          Next Trip
        </button>
      </div>
    );
  }

  return null;
}
