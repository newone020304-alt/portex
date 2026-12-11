import { fetchJson } from '@/lib/api';
import type { BookingOffer, BookingSummary } from '@/types/driver';

export const bookingService = {
  getAvailableOffers(driverId: string): Promise<BookingOffer[]> {
    return fetchJson(`/drivers/offers?driverId=${encodeURIComponent(driverId)}`);
  },

  acceptOffer(
    assignmentId: string,
    driverId: string,
  ): Promise<{ success: boolean; booking: BookingSummary }> {
    return fetchJson(`/drivers/offers/${encodeURIComponent(assignmentId)}/accept`, {
      method: 'POST',
      body: JSON.stringify({ driverId }),
    });
  },

  rejectOffer(
    assignmentId: string,
    driverId: string,
  ): Promise<{ success: boolean; message?: string }> {
    return fetchJson(`/drivers/offers/${encodeURIComponent(assignmentId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ driverId }),
    });
  },

  getActiveTrip(driverId: string): Promise<BookingSummary | null> {
    return fetchJson(`/drivers/trips/active?driverId=${encodeURIComponent(driverId)}`);
  },

  updateTripStatus(
    bookingId: string,
    driverId: string,
    status: string,
    otp?: string,
  ): Promise<BookingSummary> {
    return fetchJson(`/drivers/trips/${encodeURIComponent(bookingId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ driverId, status, otp }),
    });
  },

  async getDriverTrips(driverId: string): Promise<BookingSummary[]> {
    const all = await fetchJson(`/drivers/trips?driverId=${encodeURIComponent(driverId)}`);
    if (!Array.isArray(all)) return [];
    return all.filter((b: any) => {
      if (b.assignedDriverId || b.driverDetails?.id) {
        return b.assignedDriverId === driverId || b.driverDetails?.id === driverId;
      }
      return true;
    });
  },
};
