import React from 'react';
import { RefreshCw } from 'lucide-react';

interface AvailabilityToggleProps {
  isOnline: boolean;
  isLoading: boolean;
  errorMessage?: string;
  driverStatus?: string;
  vehicleStatus?: string;
  isRefreshingStatus?: boolean;
  wakeLockActive?: boolean;
  onRefreshStatus?: () => void;
  onToggle: () => void;
}

export function AvailabilityToggle({
  isOnline,
  isLoading,
  errorMessage,
  driverStatus,
  vehicleStatus,
  isRefreshingStatus,
  wakeLockActive,
  onRefreshStatus,
  onToggle,
}: AvailabilityToggleProps) {
  const driverApproved = !driverStatus || driverStatus === 'APPROVED';
  const vehicleActive = !vehicleStatus || vehicleStatus === 'ACTIVE';
  const needsApproval = !driverApproved || !vehicleActive;

  const statusHeadline = isOnline
    ? "You're Online"
    : !driverApproved
      ? driverStatus === 'REJECTED'
        ? 'Application Rejected'
        : driverStatus === 'SUSPENDED'
          ? 'Account Suspended'
          : 'Pending Verification'
      : !vehicleActive
        ? 'Vehicle Pending Review'
        : "You're Offline";

  const statusSubtitle = isOnline
    ? wakeLockActive
      ? 'Screen awake · Receiving ride and delivery requests'
      : 'Keep this screen open for steady GPS & ride requests'
    : !driverApproved
      ? driverStatus === 'REJECTED'
        ? 'Your registration was declined. Contact Partner Support.'
        : driverStatus === 'SUSPENDED'
          ? 'Your driver profile is suspended. Contact Partner Support.'
          : 'Your driver & vehicle records are awaiting operator approval.'
      : !vehicleActive
        ? 'Your vehicle is waiting for operator activation before going online.'
        : 'Go online to start receiving requests';

  return (
    <section aria-label="Availability Status" className="space-y-2">
      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center justify-between gap-3 transition-all duration-200">
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-[16px] leading-[22px] font-semibold text-on-surface">
            {statusHeadline}
          </h2>
          <p className="text-[13px] leading-[18px] text-on-surface-variant">
            {statusSubtitle}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isOnline}
          disabled={isLoading || needsApproval}
          onClick={onToggle}
          className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] leading-[16px] font-semibold active:scale-95 transition-all duration-200 disabled:opacity-65 ${
            isOnline
              ? 'bg-tertiary-fixed text-tertiary'
              : needsApproval
                ? 'bg-amber-100 text-amber-900'
                : 'bg-surface-container text-on-surface-variant'
          }`}
        >
          <span>
            {isLoading
              ? '…'
              : needsApproval
                ? driverStatus === 'REJECTED'
                  ? 'DECLINED'
                  : driverStatus === 'SUSPENDED'
                    ? 'PAUSED'
                    : 'REVIEW'
                : isOnline
                  ? 'ON'
                  : 'OFF'}
          </span>
          <span
            className={`w-2 h-2 rounded-full ${
              isOnline ? 'bg-tertiary' : 'bg-outline'
            }`}
          />
        </button>
      </div>

      {needsApproval && onRefreshStatus ? (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-between gap-3 text-[12px] text-amber-950">
          <span>
            An operator must approve your profile and vehicle before you can go online.
          </span>
          <button
            type="button"
            disabled={isRefreshingStatus}
            onClick={onRefreshStatus}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-900/10 hover:bg-amber-900/15 font-semibold text-amber-950 active:scale-95 transition-all disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStatus ? 'animate-spin' : ''}`} />
            <span>{isRefreshingStatus ? 'Checking…' : 'Check Status'}</span>
          </button>
        </div>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="px-3 py-2 rounded-xl bg-error-container text-on-error-container text-[12px] font-medium"
        >
          {errorMessage}
        </p>
      ) : null}
    </section>
  );
}
