'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { DriverHeader } from '@/components/layout/DriverHeader';
import { BottomNavigation } from '@/components/layout/BottomNavigation';
import { GreetingBanner } from '@/components/dashboard/GreetingBanner';
import { AvailabilityToggle } from '@/components/dashboard/AvailabilityToggle';
import { DriverStats } from '@/components/dashboard/DriverStats';
import { ServiceCategoryGrid } from '@/components/dashboard/ServiceCategoryGrid';
import { IncomingBookingCard } from '@/components/dashboard/IncomingBookingCard';
import { LoadingState } from '@/components/common/LoadingState';
import { OnboardingView } from '@/components/views/OnboardingView';
import {
  getEligibleServices,
  getVehicleSpec,
  type ServiceCategoryConfig,
} from '@/config/services';
import { useDriverStatus } from '@/hooks/useDriverStatus';
import { useBookings } from '@/hooks/useBookings';
import { useDriverLocation } from '@/hooks/useDriverLocation';
import type { PortalView } from '@/types/driver';

const NavigationDrawer = dynamic(
  () => import('@/components/layout/NavigationDrawer').then((m) => m.NavigationDrawer),
  { ssr: false },
);
const DriverLiveMap = dynamic(
  () => import('@/components/maps/DriverLiveMap').then((m) => m.DriverLiveMap),
  { ssr: false, loading: () => <div className="driver-map-empty">Loading map…</div> },
);
const TripsView = dynamic(
  () => import('@/components/views/TripsView').then((m) => m.TripsView),
);
const EarningsView = dynamic(
  () => import('@/components/views/EarningsView').then((m) => m.EarningsView),
);
const WalletView = dynamic(
  () => import('@/components/views/WalletView').then((m) => m.WalletView),
);
const AvailabilityView = dynamic(
  () => import('@/components/views/ProfileSubViews').then((m) => m.AvailabilityView),
);
const VehicleView = dynamic(
  () => import('@/components/views/ProfileSubViews').then((m) => m.VehicleView),
);
const DocumentsView = dynamic(
  () => import('@/components/views/ProfileSubViews').then((m) => m.DocumentsView),
);
const RatingsView = dynamic(
  () => import('@/components/views/ProfileSubViews').then((m) => m.RatingsView),
);
const SupportView = dynamic(
  () => import('@/components/views/ProfileSubViews').then((m) => m.SupportView),
);

export default function DriverPortalPage() {
  const [activeView, setActiveView] = useState<PortalView>('home');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceCategoryConfig | null>(null);

  const {
    driver,
    isOnline,
    isLoadingSession,
    isRefreshingProfile,
    isTogglingOnline,
    statusError,
    refreshProfile,
    signInWithGoogle,
    signInWithIdentifier,
    registerNewDriver,
    toggleOnline,
    updateDriverCoords,
    logout,
  } = useDriverStatus();

  const {
    incomingOffer,
    countdown,
    isAccepting,
    isRejecting,
    activeTrip,
    tripHistory,
    earnings,
    isUpdatingStage,
    bookingError,
    acceptOffer,
    rejectOffer,
    advanceTripStage,
    clearCompletedTrip,
  } = useBookings(driver, isOnline);

  const {
    isCalibrating,
    isStreaming,
    wakeLockActive,
    gpsNotice,
    calibrateLocation,
    toggleStreaming,
  } = useDriverLocation(driver, activeTrip, isOnline, updateDriverCoords);

  const eligibleServices = useMemo(
    () => getEligibleServices(driver?.vehicle?.type, driver?.status),
    [driver?.vehicle?.type, driver?.status],
  );

  const vehicleSpec = useMemo(
    () => getVehicleSpec(driver?.vehicle?.type),
    [driver?.vehicle?.type],
  );

  if (isLoadingSession) {
    return <LoadingState message="Loading Portex Driver Portal…" />;
  }

  if (!driver) {
    return (
      <OnboardingView
        onRegister={registerNewDriver}
        onSignIn={signInWithIdentifier}
        onSignInGoogle={signInWithGoogle}
      />
    );
  }

  const tripsCount = Number(earnings?.completedBookings ?? driver.totalTrips ?? 0);
  const earningsAmount = Number(
    earnings?.netPayableToPartner ?? earnings?.netPayableBalance ?? 0,
  );

  return (
    <div className="min-h-screen bg-background text-on-surface pb-24 antialiased">
      {/* 1. Sticky TopAppBar */}
      <DriverHeader
        driver={driver}
        hasNotification={Boolean(incomingOffer || activeTrip)}
        onBellClick={() => setActiveView('trips')}
        onAvatarClick={() => setIsDrawerOpen(true)}
      />

      {/* Main Content Container */}
      <main className="max-w-md mx-auto px-5 pt-5 space-y-5">
        {activeView === 'home' ? (
          <>
            {/* 2. GreetingBanner */}
            <GreetingBanner driverName={driver.name} isOnline={isOnline} />

            {/* 3. AvailabilityToggle Card */}
            <AvailabilityToggle
              isOnline={isOnline}
              isLoading={isTogglingOnline}
              errorMessage={statusError}
              driverStatus={driver.status}
              vehicleStatus={driver.vehicle?.status}
              isRefreshingStatus={isRefreshingProfile}
              wakeLockActive={wakeLockActive}
              onRefreshStatus={() => void refreshProfile()}
              onToggle={() => void toggleOnline()}
            />

            <DriverLiveMap driver={driver} trip={activeTrip} gpsNotice={gpsNotice} />

            {/* 4. DriverStats */}
            <DriverStats
              tripsCount={tripsCount}
              earningsAmount={earningsAmount}
              rating={driver.rating || 4.8}
              onPressTrips={() => setActiveView('trips')}
              onPressEarnings={() => setActiveView('earnings')}
              onPressRating={() => setActiveView('ratings')}
            />

            {/* 5. ServiceCategoryGrid (filtered by vehicle eligibility) */}
            <ServiceCategoryGrid
              services={eligibleServices}
              onSelectService={(category) => setSelectedService(category)}
              onOpenVehicle={() => setActiveView('vehicle')}
            />

            {/* 6. IncomingBookingCard */}
            <IncomingBookingCard
              isOnline={isOnline}
              driverStatus={driver.status}
              vehicleStatus={driver.vehicle?.status}
              offer={incomingOffer}
              countdown={countdown}
              isAccepting={isAccepting}
              isRejecting={isRejecting}
              activeTrip={activeTrip}
              isUpdatingStage={isUpdatingStage}
              errorMessage={bookingError}
              onAccept={() => void acceptOffer()}
              onReject={() => void rejectOffer()}
              onGoOnline={() => void toggleOnline()}
              onAdvanceStage={advanceTripStage}
              onOpenTripDetails={() => setActiveView('trips')}
              onClearCompleted={clearCompletedTrip}
            />
          </>
        ) : null}

        {activeView === 'trips' && (
          <TripsView
            activeTrip={activeTrip}
            tripHistory={tripHistory}
            isUpdatingStage={isUpdatingStage}
            isStreamingGps={isStreaming}
            onBackHome={() => setActiveView('home')}
            onAdvanceStage={advanceTripStage}
            onToggleGpsStream={toggleStreaming}
            onClearCompleted={clearCompletedTrip}
          />
        )}

        {activeView === 'earnings' && (
          <EarningsView
            driver={driver}
            earnings={earnings}
            onBackHome={() => setActiveView('home')}
          />
        )}

        {activeView === 'wallet' && (
          <WalletView
            earnings={earnings}
            totalTrips={tripsCount}
            onBackHome={() => setActiveView('home')}
          />
        )}

        {activeView === 'availability' && (
          <AvailabilityView
            driver={driver}
            isOnline={isOnline}
            isCalibrating={isCalibrating}
            gpsNotice={gpsNotice}
            onToggleOnline={() => void toggleOnline()}
            onCalibrateGps={() => void calibrateLocation()}
            onBackHome={() => setActiveView('home')}
          />
        )}

        {activeView === 'vehicle' && (
          <VehicleView driver={driver} onBackHome={() => setActiveView('home')} />
        )}

        {activeView === 'documents' && (
          <DocumentsView driver={driver} onBackHome={() => setActiveView('home')} />
        )}

        {activeView === 'ratings' && (
          <RatingsView driver={driver} onBackHome={() => setActiveView('home')} />
        )}

        {activeView === 'support' && (
          <SupportView onBackHome={() => setActiveView('home')} />
        )}
      </main>

      {/* Service Eligibility Quick Modal */}
      {selectedService ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-on-background/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={selectedService.title}
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-xl p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-on-surface">
                {selectedService.title}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-tertiary-fixed/45 text-tertiary text-[11px] font-semibold">
                Eligible
              </span>
            </div>
            <p className="text-[13px] text-on-surface-variant">
              {selectedService.description}
            </p>
            <p className="text-[13px] font-medium text-on-surface">
              Vehicle: {vehicleSpec?.name || driver.vehicle?.model} (
              {driver.vehicle?.registrationNumber})
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedService(null);
                  setActiveView('vehicle');
                }}
                className="h-11 rounded-xl bg-surface-container text-on-surface text-[14px] font-semibold active:scale-95 transition-all"
              >
                My Vehicle
              </button>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="h-11 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container text-on-primary text-[14px] font-semibold active:scale-95 transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 7. BottomNavigation */}
      <BottomNavigation
        activeView={activeView}
        hasActiveTripOrOffer={Boolean(incomingOffer || activeTrip)}
        onSelectTab={(tab) => setActiveView(tab)}
        onOpenDrawer={() => setIsDrawerOpen(true)}
      />

      {/* Screen 3: Slide-in Navigation Drawer */}
      <NavigationDrawer
        isOpen={isDrawerOpen}
        driver={driver}
        activeView={activeView}
        onClose={() => setIsDrawerOpen(false)}
        onNavigate={(view) => setActiveView(view)}
        onLogout={() => {
          logout();
          setActiveView('home');
        }}
      />
    </div>
  );
}
