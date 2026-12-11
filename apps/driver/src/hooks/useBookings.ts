'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { bookingService } from '@/services/bookingService';
import { earningsService } from '@/services/earningsService';
import { getSocket } from '@/lib/socket';
import type {
  BookingOffer,
  BookingSummary,
  DriverProfile,
  EarningsSummary,
} from '@/types/driver';

function playAlertChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.24, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Audio playback requires prior user interaction in some browsers
  }
}

function sendDesktopNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/icon.svg' });
    } catch {
      // Ignore notification errors on unsupported platforms
    }
  }
}

async function triggerCelebration(heavy = false) {
  try {
    const confetti = (await import('canvas-confetti')).default;
    confetti({
      particleCount: heavy ? 110 : 70,
      spread: heavy ? 85 : 65,
      origin: { y: 0.65 },
    });
  } catch {
    // Non-critical visual enhancement
  }
}

export function useBookings(driver: DriverProfile | null, isOnline: boolean) {
  const [incomingOffer, setIncomingOffer] = useState<BookingOffer | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [activeTrip, setActiveTrip] = useState<BookingSummary | null>(null);
  const [tripHistory, setTripHistory] = useState<BookingSummary[]>([]);
  const [earnings, setEarnings] = useState<EarningsSummary | null>(null);
  const [isUpdatingStage, setIsUpdatingStage] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const lastAlertedOfferIdRef = useRef<string | null>(null);

  const refreshData = useCallback(async () => {
    if (!driver?.id) return;
    try {
      const [active, earn, trips] = await Promise.all([
        bookingService.getActiveTrip(driver.id),
        earningsService.getDriverEarnings(driver.id),
        bookingService.getDriverTrips(driver.id).catch(() => []),
      ]);
      if (active) setActiveTrip(active);
      setEarnings(earn);
      setTripHistory(trips);
    } catch (err) {
      console.warn('Error refreshing driver bookings:', err);
    }
  }, [driver?.id]);

  // Initial sync when driver logs in
  useEffect(() => {
    if (!driver?.id) {
      setIncomingOffer(null);
      setActiveTrip(null);
      setTripHistory([]);
      setEarnings(null);
      return;
    }
    void refreshData();
  }, [driver?.id, refreshData]);

  const presentOffer = useCallback((offer: BookingOffer) => {
    setIncomingOffer(offer);
    const remaining = offer.expiresAt
      ? Math.max(1, Math.round((new Date(offer.expiresAt).getTime() - Date.now()) / 1000))
      : offer.expiresInSeconds || 30;
    setCountdown(remaining);
    setBookingError('');

    if (lastAlertedOfferIdRef.current !== offer.assignmentId) {
      lastAlertedOfferIdRef.current = offer.assignmentId;
      playAlertChime();
      const fare = offer.totalFare || offer.totalAmount || offer.booking?.totalAmount || 0;
      const pickup = offer.pickupAddress || offer.booking?.pickupAddress || 'Delhi NCR';
      sendDesktopNotification(
        'New Portex Request',
        `Pickup: ${pickup.slice(0, 42)} · ₹${fare}`,
      );
    }
  }, []);

  // Real-time Socket.IO subscription
  useEffect(() => {
    if (!driver?.id) return;
    const socket = getSocket();
    const joinDriverRoom = () => socket.emit('join:driver', { driverId: driver.id });
    if (socket.connected) joinDriverRoom();
    socket.on('connect', joinDriverRoom);

    const handleOffer = (offerData: BookingOffer) => {
      presentOffer(offerData);
    };

    const handleOfferExpired = (payload: { assignmentId?: string }) => {
      setIncomingOffer((current) =>
        current && current.assignmentId === payload?.assignmentId ? null : current,
      );
    };

    const handleAssigned = (payload: { driverId?: string; booking?: BookingSummary }) => {
      if (payload?.booking && (!payload.driverId || payload.driverId === driver.id)) {
        setActiveTrip(payload.booking);
        setIncomingOffer(null);
        void refreshData();
      }
    };

    const handleBookingStatus = (payload: { bookingId?: string; status?: string }) => {
      if (payload?.status === 'CANCELLED') {
        setActiveTrip((current) =>
          current && (current.id === payload.bookingId || current.bookingNumber === payload.bookingId)
            ? null
            : current,
        );
        void refreshData();
      }
    };

    socket.on('driver.offer', handleOffer);
    socket.on('driver.offer.expired', handleOfferExpired);
    socket.on('booking.assigned', handleAssigned);
    socket.on('job.assigned', handleAssigned);
    socket.on('booking.status.updated', handleBookingStatus);

    return () => {
      socket.off('connect', joinDriverRoom);
      socket.off('driver.offer', handleOffer);
      socket.off('driver.offer.expired', handleOfferExpired);
      socket.off('booking.assigned', handleAssigned);
      socket.off('job.assigned', handleAssigned);
      socket.off('booking.status.updated', handleBookingStatus);
    };
  }, [driver?.id, presentOffer, refreshData]);

  // Guaranteed polling fallback when Online and searching + foreground recovery
  useEffect(() => {
    if (!driver?.id || !isOnline || incomingOffer || activeTrip) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const offers = await bookingService.getAvailableOffers(driver.id);
        if (!cancelled && Array.isArray(offers) && offers.length > 0) {
          presentOffer(offers[0]);
        }
      } catch {
        // Silent background poll
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const socket = getSocket();
      if (!socket.connected) socket.connect();
      void poll();
      void refreshData();
    };

    void poll();
    const timer = setInterval(poll, 15_000);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [driver?.id, isOnline, incomingOffer, activeTrip, presentOffer, refreshData]);

  // Countdown tick for active incoming offer
  useEffect(() => {
    if (!incomingOffer) {
      setCountdown(0);
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setIncomingOffer(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [incomingOffer]);

  const acceptOffer = useCallback(async () => {
    if (!incomingOffer || !driver?.id || isAccepting) return;
    setIsAccepting(true);
    setBookingError('');
    try {
      const res = await bookingService.acceptOffer(incomingOffer.assignmentId, driver.id);
      setIncomingOffer(null);
      setActiveTrip(res.booking || incomingOffer.booking || null);
      void triggerCelebration(false);
      void refreshData();
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : 'Request is no longer available.',
      );
      setIncomingOffer(null);
    } finally {
      setIsAccepting(false);
    }
  }, [incomingOffer, driver?.id, isAccepting, refreshData]);

  const rejectOffer = useCallback(async () => {
    if (!incomingOffer || !driver?.id || isRejecting) return;
    setIsRejecting(true);
    setBookingError('');
    try {
      await bookingService.rejectOffer(incomingOffer.assignmentId, driver.id);
      setIncomingOffer(null);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to decline request.');
    } finally {
      setIsRejecting(false);
    }
  }, [incomingOffer, driver?.id, isRejecting]);

  const advanceTripStage = useCallback(
    async (nextStatus: string, otp?: string) => {
      if (!activeTrip || !driver?.id || isUpdatingStage) return;
      setIsUpdatingStage(true);
      setBookingError('');
      try {
        const updated = await bookingService.updateTripStatus(
          activeTrip.id,
          driver.id,
          nextStatus,
          otp,
        );
        setActiveTrip(updated);
        if (nextStatus === 'DELIVERED' || nextStatus === 'COMPLETED') {
          void triggerCelebration(true);
          void refreshData();
        }
        return updated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update trip status.';
        setBookingError(msg);
        throw err;
      } finally {
        setIsUpdatingStage(false);
      }
    },
    [activeTrip, driver?.id, isUpdatingStage, refreshData],
  );

  const clearCompletedTrip = useCallback(async () => {
    if (!activeTrip || !driver?.id) return;
    try {
      if (activeTrip.status === 'DELIVERED') {
        await bookingService.updateTripStatus(activeTrip.id, driver.id, 'COMPLETED');
      }
      setActiveTrip(null);
      await refreshData();
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to close this trip.');
    }
  }, [activeTrip, driver?.id, refreshData]);

  return {
    incomingOffer,
    countdown,
    isAccepting,
    isRejecting,
    activeTrip,
    tripHistory,
    earnings,
    isUpdatingStage,
    bookingError,
    setBookingError,
    acceptOffer,
    rejectOffer,
    advanceTripStage,
    clearCompletedTrip,
    refreshData,
  };
}
