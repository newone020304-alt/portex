'use client';

import React from 'react';
import {
  Car,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
  formatDriverCode,
  getEligibleServices,
  getVehicleSpec,
} from '@/config/services';
import type { DriverProfile } from '@/types/driver';

export function AvailabilityView({
  driver,
  isOnline,
  isCalibrating,
  gpsNotice,
  onToggleOnline,
  onCalibrateGps,
  onBackHome,
}: {
  driver: DriverProfile;
  isOnline: boolean;
  isCalibrating: boolean;
  gpsNotice: string;
  onToggleOnline: () => void;
  onCalibrateGps: () => void;
  onBackHome: () => void;
}) {
  const needsApproval =
    driver.status !== 'APPROVED' ||
    Boolean(driver.vehicle?.status && driver.vehicle.status !== 'ACTIVE');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Availability & Schedule"
        subtitle="Manage online dispatch and GPS zone"
        onBackHome={onBackHome}
      />

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[15px] font-semibold text-on-surface">Dispatch Status</p>
            <p className="text-[13px] text-on-surface-variant">
              {isOnline
                ? 'Receiving requests in Delhi NCR'
                : needsApproval
                  ? 'Awaiting operator approval before going online'
                  : 'Currently offline'}
            </p>
          </div>
          <button
            type="button"
            disabled={needsApproval && !isOnline}
            onClick={onToggleOnline}
            className={`px-4 h-9 rounded-full text-[12px] font-semibold active:scale-95 transition-all disabled:opacity-55 ${
              isOnline
                ? 'bg-tertiary-fixed text-tertiary'
                : 'bg-primary-container text-on-primary'
            }`}
          >
            {isOnline ? 'Go Offline' : needsApproval ? 'Pending Review' : 'Go Online'}
          </button>
        </div>

        <p className="text-[12px] text-on-surface-variant bg-surface-container-low rounded-lg px-3 py-2">
          Foreground browser GPS updates run every 15s while online. Mobile browsers may throttle background GPS if you switch apps or lock your screen.
        </p>

        <div className="pt-3 border-t border-outline-variant/30 flex items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-semibold text-on-surface">GPS Location</p>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              {gpsNotice ||
                (driver.currentLat && driver.currentLng
                  ? `${Number(driver.currentLat).toFixed(4)}, ${Number(driver.currentLng).toFixed(4)}`
                  : 'Connaught Place, Delhi NCR')}
            </p>
          </div>
          <button
            type="button"
            disabled={isCalibrating}
            onClick={onCalibrateGps}
            className="px-3.5 h-9 rounded-xl bg-primary-fixed text-primary-container text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{isCalibrating ? 'Syncing…' : 'Sync GPS'}</span>
          </button>
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-2.5">
        <h2 className="text-[15px] font-semibold text-on-surface">
          Active Coverage Zones
        </h2>
        <div className="flex flex-wrap gap-2">
          {[
            'Connaught Place',
            'Nehru Place',
            'Okhla Industrial',
            'Chandni Chowk',
            'Karol Bagh',
            'Gurugram Cyber City',
            'Noida Sec 62',
          ].map((zone) => (
            <span
              key={zone}
              className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/30 text-[12px] font-medium text-on-surface"
            >
              {zone}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function VehicleView({
  driver,
  onBackHome,
}: {
  driver: DriverProfile;
  onBackHome: () => void;
}) {
  const spec = getVehicleSpec(driver.vehicle?.type);
  const eligible = getEligibleServices(driver.vehicle?.type, driver.status);
  const vehicleStatus = driver.vehicle?.status;
  const vehicleIsActive = !vehicleStatus || vehicleStatus === 'ACTIVE';

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Vehicle"
        subtitle="Registered vehicle and service eligibility"
        onBackHome={onBackHome}
      />

      <div className="bg-surface-container-lowest rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="w-11 h-11 rounded-xl bg-primary-fixed text-primary-container flex items-center justify-center">
            <Car className="w-5 h-5" />
          </div>
          <StatusBadge
            label={vehicleIsActive ? 'Active' : vehicleStatus === 'PENDING' ? 'Pending Review' : vehicleStatus || 'Inactive'}
            tone={vehicleIsActive ? 'success' : vehicleStatus === 'PENDING' ? 'warning' : 'neutral'}
          />
        </div>

        <div>
          <h2 className="text-[17px] font-bold text-on-surface">
            {driver.vehicle?.model || spec?.name || 'Registered Vehicle'}
          </h2>
          <p className="text-[13px] font-semibold text-primary-container mt-0.5">
            {driver.vehicle?.registrationNumber || 'DL Plate'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-outline-variant/30 text-[13px]">
          <div>
            <span className="text-on-surface-variant block">Category</span>
            <strong className="text-on-surface">
              {spec?.name || driver.vehicle?.type?.replace(/_/g, ' ')}
            </strong>
          </div>
          <div>
            <span className="text-on-surface-variant block">Capacity</span>
            <strong className="text-on-surface">
              {driver.vehicle?.capacityKg
                ? `Up to ${driver.vehicle.capacityKg} kg`
                : spec?.capacity || 'Standard'}
            </strong>
          </div>
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-2.5">
        <h2 className="text-[15px] font-semibold text-on-surface">
          Unlocked Portex Services
        </h2>
        <p className="text-[12px] text-on-surface-variant">
          Only categories compatible with your verified vehicle appear on Home.
        </p>
        <div className="space-y-2 pt-1">
          {eligible.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low"
            >
              <div>
                <p className="text-[14px] font-semibold text-on-surface">{cat.title}</p>
                <p className="text-[12px] text-on-surface-variant">{cat.subtitle}</p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-tertiary" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DocumentsView({
  driver,
  onBackHome,
}: {
  driver: DriverProfile;
  onBackHome: () => void;
}) {
  const isApproved = driver.status === 'APPROVED';
  const vehicleActive = !driver.vehicle?.status || driver.vehicle.status === 'ACTIVE';
  const statusLabel = isApproved
    ? 'Verified'
    : driver.status === 'REJECTED'
      ? 'Declined'
      : driver.status === 'SUSPENDED'
        ? 'Suspended'
        : 'Pending';
  const statusTone = isApproved ? 'success' : driver.status === 'PENDING' ? 'warning' : 'neutral';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Documents & Verification"
        subtitle={`Partner ID: ${formatDriverCode(driver.id)}`}
        onBackHome={onBackHome}
      />

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-3">
        {[
          {
            title: 'Commercial Driving License',
            detail: driver.drivingLicenseNumber || 'Submitted for verification',
            verified: isApproved,
            label: statusLabel,
            tone: statusTone,
          },
          {
            title: 'Vehicle Registration (RC)',
            detail: driver.vehicle?.registrationNumber || 'Linked to fleet',
            verified: isApproved && vehicleActive,
            label: isApproved && vehicleActive ? 'Verified' : vehicleActive ? statusLabel : 'Pending',
            tone: (isApproved && vehicleActive ? 'success' : 'warning') as 'success' | 'warning',
          },
          {
            title: 'Partner KYC & Police Check',
            detail: driver.partner?.name || 'Delhi NCR Fleet Partner',
            verified: isApproved,
            label: statusLabel,
            tone: statusTone,
          },
        ].map((doc) => (
          <div
            key={doc.title}
            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FileCheck2 className="w-5 h-5 text-primary-container shrink-0" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-on-surface truncate">
                  {doc.title}
                </p>
                <p className="text-[12px] text-on-surface-variant truncate">{doc.detail}</p>
              </div>
            </div>
            <StatusBadge
              label={doc.label}
              tone={doc.tone as 'success' | 'warning' | 'neutral'}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RatingsView({
  driver,
  onBackHome,
}: {
  driver: DriverProfile;
  onBackHome: () => void;
}) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Ratings & Reviews"
        subtitle="Customer feedback across completed orders"
        onBackHome={onBackHome}
      />

      <div className="bg-surface-container-lowest rounded-xl p-5 shadow-sm text-center space-y-2">
        <div className="w-12 h-12 rounded-full bg-primary-fixed text-primary-container flex items-center justify-center mx-auto">
          <Star className="w-6 h-6 fill-primary-container" />
        </div>
        <p className="text-[28px] leading-[34px] font-bold text-on-surface tabular-nums">
          {Number(driver.rating || 4.8).toFixed(1)}
        </p>
        <p className="text-[13px] font-medium text-on-surface-variant">
          Based on {driver.totalTrips || 0} completed Portex trips
        </p>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-2 text-[13px]">
        <div className="flex items-center gap-2 font-semibold text-on-surface">
          <ShieldCheck className="w-4 h-4 text-primary-container" />
          <span>OTP Handover Compliance</span>
        </div>
        <p className="text-[13px] text-on-surface-variant">
          Verify the 4-digit Pickup and Delivery OTPs with customers to keep your rating high.
        </p>
      </div>
    </div>
  );
}

export function SupportView({ onBackHome }: { onBackHome: () => void }) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Help & Support"
        subtitle="Delhi NCR Partner Operations Desk"
        onBackHome={onBackHome}
      />

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-fixed text-primary-container flex items-center justify-center shrink-0">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[15px] font-semibold text-on-surface">
              24×7 Dispatch Helpline
            </p>
            <p className="text-[13px] text-on-surface-variant mt-0.5">
              Reach Delhi NCR Ops directly for OTP, route, or toll assistance.
            </p>
            <a
              href="tel:+911140007678"
              className="inline-block mt-2 text-[13px] font-semibold text-primary-container"
            >
              +91 11 4000 7678
            </a>
          </div>
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm space-y-2">
        <div className="flex items-center gap-2 font-semibold text-[15px] text-on-surface">
          <HelpCircle className="w-4 h-4 text-primary-container" />
          <span>Quick Answers</span>
        </div>
        <p className="text-[13px] text-on-surface-variant">
          • Incoming requests cascade automatically when the countdown expires.
        </p>
        <p className="text-[13px] text-on-surface-variant">
          • Partner settlements reflect an 85% net share on every completed booking.
        </p>
      </div>
    </div>
  );
}
