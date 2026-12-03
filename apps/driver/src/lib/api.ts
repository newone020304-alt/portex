const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '') || '/api/v1';

export async function fetchJson(endpoint: string, options: RequestInit = {}) {
  const url = `${API_BASE}${endpoint}`;
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message || `Request failed with status ${res.status}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error(`API Error on ${endpoint}:`, error);
    throw error;
  }
}

export async function registerDriverApi(data: {
  name: string;
  phone: string;
  email: string;
  aadhaar?: string;
  vehicleType: string;
  vehicleModel?: string;
  registrationNumber: string;
  licenseUrl?: string;
  profilePhotoUrl?: string;
}) {
  return fetchJson('/drivers/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getDriverProfile(driverId?: string) {
  const query = driverId ? `?driverId=${driverId}` : '';
  return fetchJson(`/drivers/profile${query}`);
}

export async function setDriverAvailability(
  driverId: string,
  isOnline: boolean,
  lat?: number,
  lng?: number,
) {
  return fetchJson('/drivers/availability', {
    method: 'PATCH',
    body: JSON.stringify({ driverId, isOnline, latitude: lat, longitude: lng }),
  });
}

export async function getDriverOffers(driverId: string) {
  return fetchJson(`/drivers/offers?driverId=${driverId}`);
}

export async function acceptOffer(assignmentId: string, driverId: string) {
  return fetchJson(`/drivers/offers/${assignmentId}/accept`, {
    method: 'POST',
    body: JSON.stringify({ driverId }),
  });
}

export async function rejectOffer(assignmentId: string, driverId: string) {
  return fetchJson(`/drivers/offers/${assignmentId}/reject`, {
    method: 'POST',
    body: JSON.stringify({ driverId }),
  });
}

export async function getActiveTrip(driverId: string) {
  return fetchJson(`/drivers/trips/active?driverId=${driverId}`);
}

export async function updateTripStatus(
  bookingId: string,
  driverId: string,
  status: string,
  otp?: string,
) {
  return fetchJson(`/drivers/trips/${bookingId}/status`, {
    method: 'POST',
    body: JSON.stringify({ driverId, status, otp }),
  });
}

export async function streamLocation(
  bookingId: string,
  driverId: string,
  lat: number,
  lng: number,
  speed = 28,
  heading = 90,
) {
  return fetchJson(`/drivers/trips/${bookingId}/location`, {
    method: 'POST',
    body: JSON.stringify({ driverId, latitude: lat, longitude: lng, speed, heading }),
  });
}

export async function getDriverEarnings(driverId: string) {
  return fetchJson(`/drivers/earnings?driverId=${driverId}`);
}
