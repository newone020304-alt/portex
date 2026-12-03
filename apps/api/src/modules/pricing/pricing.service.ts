import { Injectable, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DataStore, VehicleType } from '../../database/data-store';
import { LocationsService, GeoCoordinate } from '../locations/locations.service';

export interface FareQuoteRequest {
  cityId?: string;
  customerId?: string;
  pickupAddress: string;
  dropAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropLat: number;
  dropLng: number;
  vehicleType?: VehicleType;
}

export interface FareBreakdown {
  baseFare: number;
  includedKm: number;
  distanceKm: number;
  billableKm: number;
  perKmRate: number;
  distanceCharge: number;
  waitingCharge: number;
  loadingFee: number;
  platformFee: number;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  pricingVersion: number;
}

@Injectable()
export class PricingService {
  private store = DataStore.getInstance();

  constructor(private locationsService: LocationsService) {}

  /**
   * Evaluates pricing formula from Section 6 of Blueprint:
   * DistanceCharge = max(0, D - I) * R
   * Subtotal = B + DistanceCharge + W + L + P
   * Total = max(M, Subtotal) + T
   */
  calculateFare(
    distanceKm: number,
    rule: any,
    waitingMinutes = 0,
  ): FareBreakdown {
    const B = Number(rule.baseFare);
    const I = Number(rule.includedKm);
    const R = Number(rule.perKmRate);
    const M = Number(rule.minFare);
    const W = waitingMinutes * Number(rule.waitingRate || 0);
    const L = Number(rule.loadingFee || 0);
    const P = Number(rule.platformFee || 0);
    const taxRatePercent = Number(rule.taxRate || 5.0);

    const billableKm = Math.max(0, distanceKm - I);
    const distanceCharge = parseFloat((billableKm * R).toFixed(2));
    const subtotal = parseFloat((B + distanceCharge + W + L + P).toFixed(2));
    const preTaxFare = Math.max(M, subtotal);
    const taxAmount = parseFloat(((preTaxFare * taxRatePercent) / 100).toFixed(2));
    const total = parseFloat((preTaxFare + taxAmount).toFixed(2));

    return {
      baseFare: B,
      includedKm: I,
      distanceKm: parseFloat(distanceKm.toFixed(2)),
      billableKm: parseFloat(billableKm.toFixed(2)),
      perKmRate: R,
      distanceCharge,
      waitingCharge: W,
      loadingFee: L,
      platformFee: P,
      subtotal,
      taxRate: taxRatePercent,
      taxAmount,
      total,
      pricingVersion: rule.version,
    };
  }

  /**
   * Generates instant quotes for all 3 vehicle categories:
   * TWO_WHEELER, THREE_WHEELER, TATA_ACE
   */
  generateQuotes(req: FareQuoteRequest) {
    const city =
      this.store.cities.find((c) => c.id === req.cityId || c.code === 'DEL') ||
      this.store.cities[0];

    const origin: GeoCoordinate = { lat: req.pickupLat, lng: req.pickupLng };
    const destination: GeoCoordinate = { lat: req.dropLat, lng: req.dropLng };

    const metrics = this.locationsService.calculateRouteMetrics(origin, destination);

    const rules = this.store.pricingRules.filter(
      (r) => r.cityId === city.id && r.isActive,
    );

    const quotes: any[] = [];
    const customerId = req.customerId || this.store.users.find((u) => u.role === 'CUSTOMER')?.id;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes TTL

    for (const rule of rules) {
      if (req.vehicleType && rule.vehicleType !== req.vehicleType) {
        continue;
      }

      const breakdown = this.calculateFare(metrics.distanceKm, rule);

      const quoteId = uuidv4();
      const quoteObj = {
        id: quoteId,
        customerId,
        cityId: city.id,
        vehicleType: rule.vehicleType,
        pickupAddress: req.pickupAddress,
        dropAddress: req.dropAddress,
        pickupLat: req.pickupLat,
        pickupLng: req.pickupLng,
        dropLat: req.dropLat,
        dropLng: req.dropLng,
        distanceMeters: metrics.distanceMeters,
        distanceKm: metrics.distanceKm,
        durationSeconds: metrics.durationSeconds,
        durationMinutes: metrics.durationMinutes,
        fareBreakdown: breakdown,
        totalAmount: breakdown.total,
        expiresAt,
        createdAt: new Date(),
      };

      this.store.quotes.set(quoteId, quoteObj);

      quotes.push({
        quoteId,
        vehicleType: rule.vehicleType,
        distanceKm: metrics.distanceKm,
        durationMinutes: metrics.durationMinutes,
        fareBreakdown: breakdown,
        totalAmount: breakdown.total,
        expiresAt: expiresAt.toISOString(),
      });
    }

    return {
      city: { id: city.id, name: city.name, code: city.code },
      pickupAddress: req.pickupAddress,
      dropAddress: req.dropAddress,
      quotes,
    };
  }

  getQuoteById(id: string) {
    const quote = this.store.quotes.get(id);
    if (!quote) {
      throw new NotFoundException(`Quote ${id} not found or expired`);
    }
    return quote;
  }
}

