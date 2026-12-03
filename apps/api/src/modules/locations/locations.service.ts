import { Injectable } from '@nestjs/common';
import { DataStore } from '../../database/data-store';

export interface GeoCoordinate {
  lat: number;
  lng: number;
}

@Injectable()
export class LocationsService {
  private store = DataStore.getInstance();

  /**
   * Calculates real-world estimated road distance in meters between two lat/lng coordinates in Delhi NCR.
   * Uses Haversine with a 1.28x urban network routing factor.
   */
  calculateRouteMetrics(origin: GeoCoordinate, destination: GeoCoordinate) {
    const R = 6371; // Earth radius in km
    const dLat = this.deg2rad(destination.lat - origin.lat);
    const dLng = this.deg2rad(destination.lng - origin.lng);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(origin.lat)) *
        Math.cos(this.deg2rad(destination.lat)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const straightLineDistanceKm = R * c;

    // Road factor: intra-city Delhi NCR ring roads have ~1.26x factor over straight-line
    const roadDistanceKm = Math.max(0.8, straightLineDistanceKm * 1.26);
    const distanceMeters = Math.round(roadDistanceKm * 1000);

    // Speed estimate: average Delhi logistics speed ~ 22 km/h across arterial roads
    const avgSpeedKmH = 22;
    const durationHours = roadDistanceKm / avgSpeedKmH;
    const durationSeconds = Math.round(durationHours * 3600);

    return {
      distanceMeters,
      distanceKm: parseFloat(roadDistanceKm.toFixed(2)),
      durationSeconds,
      durationMinutes: Math.max(10, Math.round(durationSeconds / 60)),
    };
  }

  isPointInServiceZone(point: GeoCoordinate, cityId: string): boolean {
    const zones = this.store.serviceZones.filter(
      (z) => z.cityId === cityId && z.isActive,
    );
    if (!zones.length) return true;

    // Proximity check to active zones (< 45km radius from zone center for NCR coverage)
    return zones.some((z) => {
      const metrics = this.calculateRouteMetrics(point, z.center);
      return metrics.distanceKm <= 45.0;
    });
  }

  getSuggestedLocations() {
    return [
      {
        name: 'Connaught Place (Inner Circle)',
        address: 'Connaught Place, New Delhi, Delhi 110001',
        lat: 28.6315,
        lng: 77.2167,
      },
      {
        name: 'Nehru Place IT Hub',
        address: 'Nehru Place Commercial Complex, New Delhi 110019',
        lat: 28.5494,
        lng: 77.2533,
      },
      {
        name: 'Okhla Industrial Area Ph-III',
        address: 'Okhla Phase III, Industrial Area, New Delhi 110020',
        lat: 28.5355,
        lng: 77.2711,
      },
      {
        name: 'Chandni Chowk Wholesale Hub',
        address: 'Chandni Chowk, Old Delhi 110006',
        lat: 28.6562,
        lng: 77.2307,
      },
      {
        name: 'DLF Cyber City (Gurugram)',
        address: 'DLF Cyber City, Sector 24, Gurugram, Haryana 122002',
        lat: 28.4950,
        lng: 77.0895,
      },
      {
        name: 'Noida Sector 62 Electronic City',
        address: 'Sector 62, Noida, Uttar Pradesh 201301',
        lat: 28.6280,
        lng: 77.3649,
      },
      {
        name: 'Karol Bagh Market',
        address: 'Arya Samaj Rd, Karol Bagh, New Delhi 110005',
        lat: 28.6517,
        lng: 77.1906,
      },
      {
        name: 'Punjabi Bagh West Delhi',
        address: 'Club Road, Punjabi Bagh, New Delhi 110026',
        lat: 28.6692,
        lng: 77.1264,
      },
    ];
  }

  private deg2rad(deg: number): number {
    return deg * (Math.PI / 180);
  }
}
