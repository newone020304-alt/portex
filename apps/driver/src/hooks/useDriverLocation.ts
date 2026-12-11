'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { driverService } from '@/services/driverService';
import type { BookingSummary, DriverProfile } from '@/types/driver';

const LOCATION_INTERVAL_MS = 15_000;

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

export function useDriverLocation(
  driver: DriverProfile | null,
  activeTrip: BookingSummary | null,
  isOnline: boolean,
  onCoordsUpdated?: (lat: number, lng: number) => void,
) {
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isForeground, setIsForeground] = useState(true);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const busyRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const onCoordsRef = useRef(onCoordsUpdated);
  onCoordsRef.current = onCoordsUpdated;

  const sendPosition = useCallback(async (position: GeolocationPosition) => {
    if (!driver?.id) return;
    const { latitude, longitude, speed, heading } = position.coords;
    onCoordsRef.current?.(latitude, longitude);
    await driverService.updateLiveLocation(
      activeTrip?.id || '', driver.id, latitude, longitude,
      speed == null ? undefined : speed * 3.6,
      heading == null ? undefined : heading,
    );
    setGpsNotice(`Location updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
  }, [driver?.id, activeTrip?.id]);

  const calibrateLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setGpsNotice('This device does not provide GPS location.');
      return null;
    }
    setIsCalibrating(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 12_000, enableHighAccuracy: true, maximumAge: 5_000 }),
      );
      onCoordsRef.current?.(position.coords.latitude, position.coords.longitude);
      if (isOnline) await sendPosition(position);
      else setGpsNotice(`GPS ready (${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)})`);
      return { lat: position.coords.latitude, lng: position.coords.longitude };
    } catch (error) {
      setGpsNotice((error as GeolocationPositionError)?.code === 1
        ? 'Location access is blocked. Enable it in device settings to go online.'
        : 'Unable to read GPS. Check that location services are enabled.');
      return null;
    } finally {
      setIsCalibrating(false);
    }
  }, [isOnline, sendPosition]);

  useEffect(() => {
    if (!isOnline || !driver?.id) {
      setIsStreaming(false);
      setWakeLockActive(false);
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
      return;
    }
    if (!navigator.geolocation) {
      setGpsNotice('This device does not provide GPS location.');
      return;
    }
    let stopped = false;

    const acquireWakeLock = async () => {
      if (stopped || document.visibilityState !== 'visible') return;
      const wakeLockApi = (navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock;
      if (!wakeLockApi?.request || wakeLockRef.current) return;
      try {
        const sentinel = await wakeLockApi.request('screen');
        if (stopped) {
          void sentinel.release().catch(() => undefined);
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener?.('release', () => {
          wakeLockRef.current = null;
          if (!stopped) setWakeLockActive(false);
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    const update = () => {
      if (stopped || busyRef.current) return;
      busyRef.current = true;
      navigator.geolocation.getCurrentPosition(
        (position) => {
          void sendPosition(position)
            .catch((err) => {
              setGpsNotice(
                err instanceof Error && err.message
                  ? err.message
                  : 'GPS read, but the server did not receive it.',
              );
            })
            .finally(() => {
              busyRef.current = false;
            });
        },
        (error) => {
          busyRef.current = false;
          setGpsNotice(error.code === error.PERMISSION_DENIED ? 'Location access is blocked. Enable it in device settings.' : 'Waiting for a device GPS fix.');
        },
        { timeout: 12_000, enableHighAccuracy: true, maximumAge: 5_000 },
      );
    };

    const handleVisibilityChange = () => {
      const visible = document.visibilityState === 'visible';
      setIsForeground(visible);
      if (visible) {
        void acquireWakeLock();
        update();
      } else {
        setGpsNotice('App backgrounded — mobile OS may throttle GPS updates until you return.');
      }
    };

    setIsForeground(document.visibilityState === 'visible');
    setIsStreaming(true);
    void acquireWakeLock();
    update();
    const timer = window.setInterval(update, LOCATION_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      setIsStreaming(false);
      setWakeLockActive(false);
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
    };
  }, [isOnline, driver?.id, sendPosition]);

  return {
    isCalibrating,
    isStreaming,
    isForeground,
    wakeLockActive,
    gpsNotice,
    calibrateLocation,
    toggleStreaming: calibrateLocation,
  };
}
