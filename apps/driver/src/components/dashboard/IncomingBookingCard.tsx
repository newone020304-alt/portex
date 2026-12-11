'use client';

import React from 'react';
import { MapPin, Power, Radio } from 'lucide-react';
import { ActiveTripControls } from '@/components/common/ActiveTripControls';
import { StatusBadge } from '@/components/common/StatusBadge';
import { getVehicleSpec } from '@/config/services';
import type { BookingOffer, BookingSummary } from '@/types/driver';

interface IncomingBookingCardProps {
  isOnline: boolean;
  driverStatus?: string;
  vehicleStatus?: string;
  offer: BookingOffer | null;
  countdown: number;
  isAccepting: boolean;
  isRejecting: boolean;
  activeTrip: BookingSummary | null;
  isUpdatingStage: boolean;
  errorMessage?: string;
  onAccept: () => void;
  onReject: () => void;
  onGoOnline: () => void;
  onAdvanceStage: (nextStatus: string, otp?: string) => Promise<unknown>;
  onOpenTripDetails: () => void;
  onClearCompleted: () => void;
}

export function IncomingBookingCard({
  isOnline,
  driverStatus,
  vehicleStatus,
  offer,
  countdown,
  isAccepting,
  isRejecting,
  activeTrip,
  isUpdatingStage,
  errorMessage,
  onAccept,
  onReject,
  onGoOnline,
  onAdvanceStage,
  onOpenTripDetails,
  onClearCompleted,
}: IncomingBookingCardProps) {
  if (offer) {
    const vehicleType = offer.vehicleType || offer.booking?.vehicleType || '';
    const spec = getVehicleSpec(vehicleType);
    const fare = Math.round(
      Number(offer.totalFare ?? offer.totalAmount ?? offer.booking?.totalAmount ?? 0),
    );
    const dist = offer.distanceKm ?? offer.booking?.distanceKm ?? '—';
    const pickup = offer.pickupAddress || offer.booking?.pickupAddress || 'Pickup location';
    const drop = offer.dropAddress || offer.booking?.dropAddress || 'Drop location';

    return (
      <section aria-label="Incoming Booking Request" id="incoming-booking-section">
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-md ring-1 ring-primary-fixed space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[16px] leading-[22px] font-semibold text-on-surface">
                Active Request
              </span>
              <StatusBadge label="NEW" tone="primary" />
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-medium truncate">
              {spec?.name || vehicleType.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-tertiary shrink-0" />
                <span className="text-[14px] leading-[20px] text-on-surface font-medium truncate">
                  Pickup: {pickup}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-primary-container shrink-0" />
                <span className="text-[14px] leading-[20px] text-on-surface font-medium truncate">
                  Drop: {drop}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-on-surface-variant pt-0.5">
                <MapPin className="w-4 h-4 shrink-0" />
                <span className="text-[13px] leading-[18px] tabular-nums">
                  Distance: {dist} km
                </span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[24px] leading-[30px] tracking-[-0.015em] font-bold text-primary-container tabular-nums">
                ₹{fare.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {errorMessage ? (
            <p role="alert" className="text-[12px] font-medium text-error">
              {errorMessage}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={isAccepting || isRejecting}
              onClick={onReject}
              className="h-12 rounded-xl bg-surface-container-lowest ring-1 ring-outline-variant text-on-surface-variant text-[15px] font-semibold hover:bg-surface-container active:scale-95 transition-all duration-200 disabled:opacity-55"
            >
              {isRejecting ? 'Declining…' : 'Reject'}
            </button>
            <button
              type="button"
              disabled={isAccepting || isRejecting}
              onClick={onAccept}
              className="h-12 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-on-primary text-[15px] font-semibold shadow-sm active:scale-95 transition-all duration-200 disabled:opacity-65 tabular-nums"
            >
              {isAccepting ? 'Accepting…' : `Accept (${countdown}s)`}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (activeTrip) {
    const isDone =
      activeTrip.status === 'DELIVERED' || activeTrip.status === 'COMPLETED';
    return (
      <section aria-label="Active Trip" id="incoming-booking-section">
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-md ring-1 ring-primary-fixed space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[16px] font-semibold text-on-surface">
                Active Trip
              </span>
              <span className="block text-[11px] font-medium text-on-surface-variant">
                #{activeTrip.bookingNumber || activeTrip.id.slice(0, 8)}
              </span>
            </div>
            <StatusBadge
              label={activeTrip.status.replace(/_/g, ' ')}
              tone={isDone ? 'success' : 'primary'}
            />
          </div>

          <div className="p-3 rounded-lg bg-surface-container-low space-y-2 text-[13px]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-tertiary shrink-0" />
              <span className="font-medium text-on-surface truncate">
                {activeTrip.pickupAddress}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-container shrink-0" />
              <span className="font-medium text-on-surface truncate">
                {activeTrip.dropAddress}
              </span>
            </div>
          </div>

          <ActiveTripControls
            trip={activeTrip}
            isUpdating={isUpdatingStage}
            compact
            onAdvanceStage={onAdvanceStage}
            onClearCompleted={onClearCompleted}
          />

          {!isDone ? (
            <button
              type="button"
              onClick={onOpenTripDetails}
              className="w-full text-center text-[12px] font-semibold text-primary-container hover:underline"
            >
              View full trip timeline →
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  if (isOnline) {
    return (
      <section aria-label="Searching for Bookings" id="incoming-booking-section">
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-primary-fixed text-primary-container flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-on-surface">
              Searching for requests
            </p>
            <p className="text-[13px] text-on-surface-variant">
              Compatible ride &amp; logistics bookings will appear here.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const awaitingApproval =
    Boolean(driverStatus && driverStatus !== 'APPROVED') ||
    Boolean(vehicleStatus && vehicleStatus !== 'ACTIVE');

  return (
    <section aria-label="Offline Prompt" id="incoming-booking-section">
      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-surface-container text-on-surface-variant flex items-center justify-center shrink-0">
            <Power className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-on-surface">
              {awaitingApproval ? 'Approval Required' : "You're Offline"}
            </p>
            <p className="text-[13px] text-on-surface-variant">
              {awaitingApproval
                ? 'Only approved drivers with an active vehicle can receive offers.'
                : 'Go online to receive compatible trips.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={awaitingApproval}
          onClick={onGoOnline}
          className="px-4 h-10 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-on-primary text-[13px] font-semibold shrink-0 active:scale-95 transition-all disabled:opacity-50"
        >
          {awaitingApproval ? 'Pending' : 'Go Online'}
        </button>
      </div>
    </section>
  );
}
