'use client';

import React from 'react';
import { Navigation, Radio, MapPin } from 'lucide-react';
import { ActiveTripControls } from '@/components/common/ActiveTripControls';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { BookingSummary } from '@/types/driver';

interface TripsViewProps {
  activeTrip: BookingSummary | null;
  tripHistory: BookingSummary[];
  isUpdatingStage: boolean;
  isStreamingGps: boolean;
  onBackHome: () => void;
  onAdvanceStage: (nextStatus: string, otp?: string) => Promise<unknown>;
  onToggleGpsStream: () => void;
  onClearCompleted: () => void;
}

const STAGES = [
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'DRIVER_ARRIVING', label: 'Arriving' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'DELIVERED', label: 'Delivered' },
];

export function TripsView({
  activeTrip,
  tripHistory,
  isUpdatingStage,
  isStreamingGps,
  onBackHome,
  onAdvanceStage,
  onToggleGpsStream,
  onClearCompleted,
}: TripsViewProps) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="My Trips"
        subtitle="Active dispatch and completed deliveries"
        onBackHome={onBackHome}
      />

      {activeTrip ? (
        <section
          className="bg-surface-container-lowest rounded-xl p-4 shadow-md ring-1 ring-primary-fixed space-y-4"
          aria-label="Active trip controls"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Active Dispatch
              </span>
              <h2 className="text-[17px] font-bold text-on-surface">
                #{activeTrip.bookingNumber || activeTrip.id.slice(0, 8)}
              </h2>
            </div>
            <StatusBadge
              label={activeTrip.status.replace(/_/g, ' ')}
              tone={
                activeTrip.status === 'DELIVERED' || activeTrip.status === 'COMPLETED'
                  ? 'success'
                  : 'primary'
              }
            />
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {STAGES.map((stage, idx) => {
              const order = [
                'ASSIGNED',
                'DRIVER_ARRIVING',
                'PICKED_UP',
                'IN_TRANSIT',
                'DELIVERED',
                'COMPLETED',
              ];
              const curIdx = order.indexOf(activeTrip.status);
              const done = curIdx >= idx && curIdx !== -1;
              const current = activeTrip.status === stage.key;

              return (
                <div
                  key={stage.key}
                  className={`py-2 px-1 rounded-lg text-center text-[11px] font-semibold ${
                    current
                      ? 'bg-primary-container text-on-primary'
                      : done
                        ? 'bg-tertiary-fixed/45 text-tertiary'
                        : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {stage.label}
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-2.5 text-[13px]">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-tertiary mt-0.5 shrink-0" />
              <div>
                <span className="block text-[11px] font-semibold text-on-surface-variant uppercase">
                  Pickup
                </span>
                <p className="font-medium text-on-surface">{activeTrip.pickupAddress}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-primary-container mt-0.5 shrink-0" />
              <div>
                <span className="block text-[11px] font-semibold text-on-surface-variant uppercase">
                  Drop
                </span>
                <p className="font-medium text-on-surface">{activeTrip.dropAddress}</p>
              </div>
            </div>
          </div>

          <ActiveTripControls
            trip={activeTrip}
            isUpdating={isUpdatingStage}
            onAdvanceStage={onAdvanceStage}
            onClearCompleted={onClearCompleted}
          />

          {['ASSIGNED', 'DRIVER_ARRIVING', 'PICKED_UP', 'IN_TRANSIT'].includes(
            activeTrip.status,
          ) && (
            <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
              <div className="flex items-center gap-2 text-[13px]">
                <Navigation className="w-4 h-4 text-primary-container" />
                <span className="font-medium text-on-surface">Live GPS Stream</span>
              </div>
              <button
                type="button"
                onClick={onToggleGpsStream}
                className={`px-3.5 h-8 rounded-full text-[12px] font-semibold active:scale-95 transition-all ${
                  isStreamingGps
                    ? 'bg-primary-container text-on-primary'
                    : 'bg-primary-fixed text-primary-container'
                }`}
              >
                {isStreamingGps ? 'Update GPS now' : 'Check GPS'}
              </button>
            </div>
          )}
        </section>
      ) : (
        <div className="bg-surface-container-lowest rounded-xl p-5 shadow-sm text-center space-y-2">
          <Radio className="w-7 h-7 text-primary-container mx-auto" />
          <p className="text-[15px] font-semibold text-on-surface">
            No active trip right now
          </p>
          <p className="text-[13px] text-on-surface-variant">
            Accept an incoming request from Home to manage pickup and delivery stages.
          </p>
        </div>
      )}

      <section className="space-y-2.5" aria-label="Trip history">
        <h2 className="text-[16px] font-semibold text-on-surface">Recent Trips</h2>
        {tripHistory.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm text-[13px] text-on-surface-variant text-center">
            Completed trips will appear here.
          </div>
        ) : (
          tripHistory.map((trip) => (
            <article
              key={trip.id}
              className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold text-on-surface">
                  #{trip.bookingNumber || trip.id.slice(0, 8)}
                </span>
                <StatusBadge
                  label={trip.status.replace(/_/g, ' ')}
                  tone={
                    trip.status === 'COMPLETED' || trip.status === 'DELIVERED'
                      ? 'success'
                      : 'neutral'
                  }
                />
              </div>
              <p className="text-[13px] text-on-surface-variant line-clamp-1">
                {trip.pickupAddress} → {trip.dropAddress}
              </p>
              <div className="flex items-center justify-between text-[13px] pt-1">
                <span className="text-on-surface-variant">
                  {trip.vehicleType.replace(/_/g, ' ')}
                </span>
                <strong className="text-primary-container tabular-nums">
                  ₹{Number(trip.totalAmount || trip.fare || 0).toLocaleString('en-IN')}
                </strong>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
