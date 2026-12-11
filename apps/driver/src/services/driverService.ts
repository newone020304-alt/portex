import { fetchJson } from '@/lib/api';
import type { DriverProfile } from '@/types/driver';

export interface RegisterDriverPayload {
  name: string;
  phone: string;
  email: string;
  aadhaar?: string;
  vehicleType: string;
  vehicleModel?: string;
  registrationNumber: string;
  licenseUrl?: string;
  profilePhotoUrl?: string;
  idToken?: string;
}

export interface DriverAuthResponse {
  registrationRequired: boolean;
  accessToken?: string;
  driver?: DriverProfile;
  identity?: { email: string; name: string; picture?: string };
}

export const driverService = {
  signInWithGoogle(idToken: string): Promise<DriverAuthResponse> {
    return fetchJson('/auth/google/driver', { method: 'POST', body: JSON.stringify({ idToken }) });
  },

  signInWithIdentifier(identifier: string): Promise<DriverAuthResponse> {
    return fetchJson('/auth/driver/login', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    });
  },

  getProfile(driverId: string): Promise<DriverProfile> {
    return fetchJson(`/drivers/profile?driverId=${encodeURIComponent(driverId)}`);
  },

  setOnlineStatus(
    driverId: string,
    isOnline: boolean,
    latitude?: number,
    longitude?: number,
  ): Promise<{ success: boolean; isOnline: boolean; driverId: string }> {
    return fetchJson('/drivers/availability', {
      method: 'PATCH',
      body: JSON.stringify({ driverId, isOnline, latitude, longitude }),
    });
  },

  updateLocation(
    bookingId: string,
    driverId: string,
    latitude: number,
    longitude: number,
    speed?: number,
    heading?: number,
  ) {
    return fetchJson(`/drivers/trips/${encodeURIComponent(bookingId)}/location`, {
      method: 'POST',
      body: JSON.stringify({ driverId, latitude, longitude, speed, heading }),
    });
  },

  updateLiveLocation(
    bookingId: string,
    driverId: string,
    latitude: number,
    longitude: number,
    speed?: number,
    heading?: number,
  ) {
    return fetchJson('/drivers/location', {
      method: 'POST',
      body: JSON.stringify({ bookingId: bookingId || undefined, driverId, latitude, longitude, speed, heading }),
    });
  },

  register(payload: RegisterDriverPayload): Promise<{ accessToken: string; driver: DriverProfile }> {
    return fetchJson('/drivers/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
