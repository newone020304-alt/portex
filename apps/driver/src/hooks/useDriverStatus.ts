'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSocket } from '@/lib/socket';
import { driverService, type RegisterDriverPayload } from '@/services/driverService';
import type { DriverProfile } from '@/types/driver';

const SESSION_KEY = 'portex_driver_session';
const TOKEN_KEY = 'portex_driver_access_token';

function readCachedSession(): DriverProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.id === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedSession(profile: DriverProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    if (profile) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(profile));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Storage may be disabled in private mode
  }
}

export function useDriverStatus() {
  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isRefreshingProfile, setIsRefreshingProfile] = useState(false);
  const [isTogglingOnline, setIsTogglingOnline] = useState(false);
  const [statusError, setStatusError] = useState('');

  const refreshProfile = useCallback(async (driverIdOverride?: string) => {
    const targetId = driverIdOverride || driver?.id;
    if (!targetId) return null;
    setIsRefreshingProfile(true);
    try {
      const freshProfile = await driverService.getProfile(targetId);
      setDriver((prev) => {
        const merged: DriverProfile = {
          ...(prev || {}),
          ...freshProfile,
        };
        writeCachedSession(merged);
        return merged;
      });
      setStatusError('');
      return freshProfile;
    } catch {
      return null;
    } finally {
      setIsRefreshingProfile(false);
    }
  }, [driver?.id]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const cached = readCachedSession();
      if (!cached?.id || !window.localStorage.getItem(TOKEN_KEY)) {
        writeCachedSession(null);
        if (active) setIsLoadingSession(false);
        return;
      }
      try {
        const freshProfile = await driverService.getProfile(cached.id);
        const merged: DriverProfile = {
          ...cached,
          ...freshProfile,
        };
        if (active) {
          setDriver(merged);
          writeCachedSession(merged);
        }
      } catch {
        writeCachedSession(null);
      } finally {
        if (active) setIsLoadingSession(false);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!driver?.id) return;
    const socket = getSocket();
    const joinDriver = () => socket.emit('join:driver', { driverId: driver.id });
    if (socket.connected) joinDriver();
    socket.on('connect', joinDriver);

    const handleDriverStatus = (payload: { driverId?: string; status?: string; isOnline?: boolean; vehicleStatus?: string }) => {
      if (!payload?.driverId || payload.driverId !== driver.id) return;
      void refreshProfile(driver.id);
    };

    socket.on('driver.status.updated', handleDriverStatus);
    return () => {
      socket.off('connect', joinDriver);
      socket.off('driver.status.updated', handleDriverStatus);
    };
  }, [driver?.id, refreshProfile]);

  useEffect(() => {
    if (!driver?.id) return;
    const needsApproval =
      driver.status !== 'APPROVED' ||
      (driver.vehicle?.status && driver.vehicle.status !== 'ACTIVE');
    if (!needsApproval) return;

    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshProfile(driver.id);
      }
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshProfile(driver.id);
      }
    }, 20_000);
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [driver?.id, driver?.status, driver?.vehicle?.status, refreshProfile]);

  const signInWithGoogle = useCallback(async (idToken: string) => {
    setStatusError('');
    const auth = await driverService.signInWithGoogle(idToken);
    if (auth.registrationRequired || !auth.driver || !auth.accessToken) return auth;
    window.localStorage.setItem(TOKEN_KEY, auth.accessToken);
    const profile = auth.driver;
    setDriver(profile);
    writeCachedSession(profile);
    return auth;
  }, []);

  const signInWithIdentifier = useCallback(async (identifier: string) => {
    setStatusError('');
    const auth = await driverService.signInWithIdentifier(identifier);
    if (auth.registrationRequired || !auth.driver || !auth.accessToken) return auth;
    window.localStorage.setItem(TOKEN_KEY, auth.accessToken);
    const profile = auth.driver;
    setDriver(profile);
    writeCachedSession(profile);
    return auth;
  }, []);

  const registerNewDriver = useCallback(async (payload: RegisterDriverPayload) => {
    setStatusError('');
    const created = await driverService.register(payload);
    window.localStorage.setItem(TOKEN_KEY, created.accessToken);
    const enriched: DriverProfile = {
      ...created.driver,
      email: payload.email,
      licenseUrl: payload.licenseUrl,
      profilePhotoUrl: payload.profilePhotoUrl,
      drivingLicenseNumber: payload.aadhaar,
    };
    setDriver(enriched);
    writeCachedSession(enriched);
    return enriched;
  }, []);

  const toggleOnline = useCallback(
    async (coords?: { latitude: number; longitude: number }) => {
      if (!driver || isTogglingOnline) return;
      const nextOnline = !driver.isOnline;
      setIsTogglingOnline(true);
      setStatusError('');

      try {
        if (nextOnline && driver.status !== 'APPROVED') {
          throw new Error('Your driver profile must be approved by an operator before going online.');
        }
        if (nextOnline && driver.vehicle?.status && driver.vehicle.status !== 'ACTIVE') {
          throw new Error('Your registered vehicle must be approved and active before going online.');
        }

        let lat = coords?.latitude ?? driver.currentLat;
        let lng = coords?.longitude ?? driver.currentLng;

        if (nextOnline) {
          if (typeof navigator !== 'undefined' && navigator.geolocation) {
            try {
              const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                  timeout: 7000,
                  enableHighAccuracy: true,
                });
              });
              lat = pos.coords.latitude;
              lng = pos.coords.longitude;
            } catch {
              throw new Error('Location permission is required to go online. Enable GPS and try again.');
            }
          } else {
            throw new Error('This device does not provide GPS location.');
          }
        }

        await driverService.setOnlineStatus(driver.id, nextOnline, lat, lng);
        const updated: DriverProfile = {
          ...driver,
          isOnline: nextOnline,
          currentLat: lat,
          currentLng: lng,
          lastLocationAt: nextOnline ? new Date().toISOString() : driver.lastLocationAt,
        };
        setDriver(updated);
        writeCachedSession(updated);

        if (
          nextOnline &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'default'
        ) {
          void Notification.requestPermission();
        }
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : 'Unable to update availability right now.',
        );
      } finally {
        setIsTogglingOnline(false);
      }
    },
    [driver, isTogglingOnline],
  );

  const logout = useCallback(() => {
    setDriver(null);
    setStatusError('');
    writeCachedSession(null);
    if (typeof window !== 'undefined') window.localStorage.removeItem(TOKEN_KEY);
  }, []);

  const updateDriverCoords = useCallback((lat: number, lng: number) => {
    setDriver((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        currentLat: lat,
        currentLng: lng,
        lastLocationAt: new Date().toISOString(),
      };
      writeCachedSession(updated);
      return updated;
    });
  }, []);

  return {
    driver,
    isOnline: Boolean(driver?.isOnline),
    isLoadingSession,
    isRefreshingProfile,
    isTogglingOnline,
    statusError,
    setStatusError,
    refreshProfile,
    signInWithGoogle,
    signInWithIdentifier,
    registerNewDriver,
    toggleOnline,
    updateDriverCoords,
    logout,
  };
}
