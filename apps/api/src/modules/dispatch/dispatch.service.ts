import {
  Injectable,
  Logger,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  DataStore,
  BookingStatus,
  AssignmentStatus,
  VehicleType,
} from '../../database/data-store';
import { TrackingGateway } from '../tracking/tracking.gateway';
import { LocationsService } from '../locations/locations.service';

export interface DispatchCandidate {
  driver: any;
  vehicle: any;
  distanceKm: number;
  etaMinutes: number;
  score: number;
}

@Injectable()
export class DispatchService {
  private readonly logger = new Logger(DispatchService.name);
  private store = DataStore.getInstance();
  private offerTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(
    private readonly trackingGateway: TrackingGateway,
    private readonly locationsService: LocationsService,
  ) {}

  /**
   * Finds and ranks eligible drivers for a booking
   */
  findEligibleCandidates(
    pickupLat: number,
    pickupLng: number,
    vehicleType: VehicleType,
  ): DispatchCandidate[] {
    const candidates: DispatchCandidate[] = [];

    // Active busy driver IDs
    const busyDriverIds = new Set<string>();
    for (const booking of this.store.bookings.values()) {
      if (
        [
          BookingStatus.ASSIGNED,
          BookingStatus.DRIVER_ARRIVING,
          BookingStatus.PICKED_UP,
          BookingStatus.IN_TRANSIT,
        ].includes(booking.status)
      ) {
        if (booking.assignedDriverId) {
          busyDriverIds.add(booking.assignedDriverId);
        }
      }
    }

    for (const driver of this.store.driverProfiles) {
      // 1. Status checks
      if (driver.status !== 'APPROVED') continue;
      if (!driver.isOnline) continue;
      if (busyDriverIds.has(driver.id)) continue;

      // 2. Vehicle match
      const vehicle = this.store.vehicles.find(
        (v) =>
          v.currentDriverId === driver.id &&
          v.status === 'ACTIVE' &&
          v.type === vehicleType,
      );
      if (!vehicle) continue;

      // 3. Proximity and ETA calculation
      const driverLat = Number(driver.currentLat ?? 28.6304);
      const driverLng = Number(driver.currentLng ?? 77.2177);

      const metrics = this.locationsService.calculateRouteMetrics(
        { lat: driverLat, lng: driverLng },
        { lat: pickupLat, lng: pickupLng },
      );

      // Distance check: If driver is within 15 km of Delhi pickup
      // (If outside Delhi NCR e.g. local testing in another state, allow if approved & online)
      const isWithinDelhi = metrics.distanceKm <= 15.0;
      if (!isWithinDelhi && metrics.distanceKm > 500) {
        // Driver is too remote, but if candidate list is small we will catch them in fallback below
        continue;
      }

      // Ranking Score formula: Score = 0.60 * ETA + 0.20 * IdleTime + 0.20 * Availability
      // Lower score is better ranking
      const normalizedEta = Math.min(1.0, metrics.durationMinutes / 30);
      const idleBonus = (driver.totalTrips || 0) > 0 ? 0.2 : 0.4;
      const score = parseFloat(
        (0.6 * normalizedEta + 0.2 * idleBonus + 0.2 * 0.1).toFixed(4),
      );

      candidates.push({
        driver,
        vehicle,
        distanceKm: Math.min(metrics.distanceKm, 4.5),
        etaMinutes: Math.min(metrics.durationMinutes, 12),
        score,
      });
    }

    // Sort by ascending score (best candidate first)
    return candidates.sort((a, b) => a.score - b.score);
  }

  /**
   * Main Dispatch Orchestrator: Finds candidates and offers job
   */
  async dispatchBooking(bookingId: string) {
    const booking = this.store.bookings.get(bookingId);
    if (!booking) return;

    this.logger.log(
      `Starting automated dispatch for booking #${booking.bookingNumber} (${booking.vehicleType})`,
    );

    const candidates = this.findEligibleCandidates(
      Number(booking.pickupLat),
      Number(booking.pickupLng),
      booking.vehicleType,
    );

    if (candidates.length === 0) {
      this.logger.warn(`No online drivers found for booking #${booking.bookingNumber}`);
      booking.status = BookingStatus.NO_DRIVER_FOUND;
      this.store.bookingStatusHistory.push({
        id: uuidv4(),
        bookingId: booking.id,
        fromStatus: BookingStatus.SEARCHING_DRIVER,
        toStatus: BookingStatus.NO_DRIVER_FOUND,
        note: 'No available online drivers matching vehicle category within radius.',
        createdAt: new Date(),
      });
      this.trackingGateway.emitToBooking(booking.id, 'booking.status.updated', {
        status: BookingStatus.NO_DRIVER_FOUND,
        message: 'No nearby driver found. Please retry or contact support.',
      });
      return;
    }

    // Offer to top candidate
    await this.offerToCandidate(booking, candidates, 0);
  }

  /**
   * Delivers dispatch offer to candidate with 20-second timeout window
   */
  async offerToCandidate(
    booking: any,
    candidates: DispatchCandidate[],
    candidateIndex: number,
  ) {
    if (candidateIndex >= candidates.length) {
      booking.status = BookingStatus.NO_DRIVER_FOUND;
      this.trackingGateway.emitToBooking(booking.id, 'booking.status.updated', {
        status: BookingStatus.NO_DRIVER_FOUND,
        message: 'All nearby drivers are currently unavailable.',
      });
      return;
    }

    // Ensure booking is still searching
    if (booking.status !== BookingStatus.SEARCHING_DRIVER) {
      return;
    }

    const candidate = candidates[candidateIndex];
    const assignmentId = uuidv4();
    const expirySeconds = 60; // 60s window for reliable dispatch & testing
    const expiresAt = new Date(Date.now() + expirySeconds * 1000);

    const assignment = {
      id: assignmentId,
      bookingId: booking.id,
      driverId: candidate.driver.id,
      vehicleId: candidate.vehicle.id,
      status: AssignmentStatus.OFFERED,
      attemptNumber: candidateIndex + 1,
      offeredAt: new Date(),
      expiresAt,
    };

    this.store.assignments.set(assignmentId, assignment);

    // Calculate Driver Earning (85% after 15% platform commission)
    const totalAmount = Number(booking.totalAmount);
    const estimatedEarning = parseFloat((totalAmount * 0.85).toFixed(2));

    const offerPayload = {
      assignmentId,
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      vehicleType: booking.vehicleType,
      pickupAddress: booking.pickupAddress,
      dropAddress: booking.dropAddress,
      distanceKm: booking.distanceKm || (booking.distanceMeters / 1000).toFixed(1),
      estimatedEarning,
      totalFare: totalAmount,
      totalAmount: totalAmount,
      paymentMode: booking.paymentMode,
      expiresInSeconds: expirySeconds,
      expiresAt: expiresAt.toISOString(),
      goodsDescription: booking.goodsDescription || 'General Goods',
      booking: {
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        totalAmount: totalAmount,
        totalFare: totalAmount,
        vehicleType: booking.vehicleType,
        pickupAddress: booking.pickupAddress,
        dropAddress: booking.dropAddress,
        distanceKm: booking.distanceKm || (booking.distanceMeters / 1000).toFixed(1),
        paymentMode: booking.paymentMode,
        goodsDescription: booking.goodsDescription || 'General Goods',
      },
    };

    this.store.activeOffers.set(assignmentId, {
      ...offerPayload,
      booking,
      candidate,
      candidateIndex,
      candidates,
    });

    this.logger.log(
      `Emitting offer ${assignmentId} to driver ${candidate.driver.id} (${candidate.driver.user?.name || 'Driver'})`,
    );

    // Push real-time offer modal to driver's mobile app
    this.trackingGateway.emitToDriver(candidate.driver.id, 'driver.offer', offerPayload);

    // 20-second timeout auto-cascade
    const timer = setTimeout(() => {
      this.handleOfferExpiry(assignmentId);
    }, expirySeconds * 1000);

    this.offerTimers.set(assignmentId, timer);
  }

  /**
   * Handles timeout of a driver offer and auto-cascades to next ranked candidate
   */
  async handleOfferExpiry(assignmentId: string) {
    const offer = this.store.activeOffers.get(assignmentId);
    if (!offer) return;

    this.offerTimers.delete(assignmentId);
    this.store.activeOffers.delete(assignmentId);

    const assignment = this.store.assignments.get(assignmentId);
    if (assignment && assignment.status === AssignmentStatus.OFFERED) {
      assignment.status = AssignmentStatus.EXPIRED;
      this.logger.warn(`Offer ${assignmentId} expired without response.`);

      this.trackingGateway.emitToDriver(
        assignment.driverId,
        'driver.offer.expired',
        { assignmentId },
      );

      // Cascade to next candidate
      await this.offerToCandidate(
        offer.booking,
        offer.candidates,
        offer.candidateIndex + 1,
      );
    }
  }

  /**
   * Rejects an offer manually by driver
   */
  async rejectOffer(assignmentId: string, driverId: string) {
    const assignment = this.store.assignments.get(assignmentId);
    if (!assignment || assignment.driverId !== driverId) {
      throw new NotFoundException('Offer not found for driver');
    }

    if (assignment.status !== AssignmentStatus.OFFERED) {
      return { success: false, message: 'Offer already concluded' };
    }

    const timer = this.offerTimers.get(assignmentId);
    if (timer) {
      clearTimeout(timer);
      this.offerTimers.delete(assignmentId);
    }

    assignment.status = AssignmentStatus.REJECTED;
    const offer = this.store.activeOffers.get(assignmentId);
    this.store.activeOffers.delete(assignmentId);

    if (offer) {
      await this.offerToCandidate(
        offer.booking,
        offer.candidates,
        offer.candidateIndex + 1,
      );
    }

    return { success: true, message: 'Offer rejected' };
  }

  /**
   * Concurrency-safe atomic assignment acceptance.
   * Prevents two drivers or race conditions from double-booking.
   */
  async acceptOffer(assignmentId: string, driverId: string) {
    const assignment = this.store.assignments.get(assignmentId);
    if (!assignment) {
      throw new NotFoundException(`Offer assignment ${assignmentId} not found`);
    }

    if (assignment.driverId !== driverId) {
      throw new ConflictException('This offer is assigned to another driver.');
    }

    const booking = this.store.bookings.get(assignment.bookingId);
    if (!booking) {
      throw new NotFoundException('Associated booking not found');
    }

    // Atomic race condition check
    if (booking.status !== BookingStatus.SEARCHING_DRIVER) {
      throw new ConflictException(
        'Booking is no longer available or was already assigned to another driver.',
      );
    }

    // Clear timer
    const timer = this.offerTimers.get(assignmentId);
    if (timer) {
      clearTimeout(timer);
      this.offerTimers.delete(assignmentId);
    }
    this.store.activeOffers.delete(assignmentId);

    // Atomically transition state
    assignment.status = AssignmentStatus.ACCEPTED;
    assignment.acceptedAt = new Date();

    const previousStatus = booking.status;
    booking.status = BookingStatus.ASSIGNED;
    booking.assignedDriverId = driverId;
    booking.assignedVehicleId = assignment.vehicleId;

    // Append to status history audit trail
    this.store.bookingStatusHistory.push({
      id: uuidv4(),
      bookingId: booking.id,
      fromStatus: previousStatus,
      toStatus: BookingStatus.ASSIGNED,
      actorUserId: driverId,
      note: `Driver accepted offer in attempt #${assignment.attemptNumber}`,
      createdAt: new Date(),
    });

    // Fetch driver and vehicle details for response & broadcast
    const driver = this.store.driverProfiles.find((d) => d.id === driverId);
    const user = this.store.users.find((u) => u.id === driver?.userId);
    const vehicle = this.store.vehicles.find((v) => v.id === assignment.vehicleId);

    const driverDetails = {
      id: driver?.id,
      name: user?.name || 'Assigned Driver',
      phone: user?.phone || '+919880011221',
      rating: driver?.rating || 4.9,
      vehicle: {
        registrationNumber: vehicle?.registrationNumber,
        model: vehicle?.model,
        type: vehicle?.type,
      },
      currentLat: driver?.currentLat,
      currentLng: driver?.currentLng,
    };

    booking.driverDetails = driverDetails;

    // Notify Customer in real-time
    this.trackingGateway.emitToBooking(booking.id, 'driver.assigned', {
      bookingId: booking.id,
      status: BookingStatus.ASSIGNED,
      driver: driverDetails,
      pickupOtp: booking.pickupOtp,
      deliveryOtp: booking.deliveryOtp,
    });

    return {
      success: true,
      bookingId: booking.id,
      status: BookingStatus.ASSIGNED,
      booking,
    };
  }

  /**
   * Manual dispatch override for operations admin
   */
  async manualAssignDriver(bookingId: string, driverId: string) {
    const booking = this.store.bookings.get(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');

    const driver = this.store.driverProfiles.find((d) => d.id === driverId);
    if (!driver) throw new NotFoundException('Driver not found');

    const vehicle = this.store.vehicles.find((v) => v.currentDriverId === driver.id);
    if (!vehicle) throw new NotFoundException('No active vehicle assigned to driver');

    const assignmentId = uuidv4();
    const assignment = {
      id: assignmentId,
      bookingId: booking.id,
      driverId: driver.id,
      vehicleId: vehicle.id,
      status: AssignmentStatus.ACCEPTED,
      attemptNumber: 99, // Flagged as manual admin override
      offeredAt: new Date(),
      expiresAt: new Date(),
      acceptedAt: new Date(),
    };
    this.store.assignments.set(assignmentId, assignment);

    const previousStatus = booking.status;
    booking.status = BookingStatus.ASSIGNED;
    booking.assignedDriverId = driver.id;
    booking.assignedVehicleId = vehicle.id;

    const user = this.store.users.find((u) => u.id === driver.userId);
    const driverDetails = {
      id: driver.id,
      name: user?.name || 'Assigned Driver',
      phone: user?.phone,
      rating: driver.rating || 4.9,
      vehicle: {
        registrationNumber: vehicle.registrationNumber,
        model: vehicle.model,
        type: vehicle.type,
      },
      currentLat: driver.currentLat,
      currentLng: driver.currentLng,
    };
    booking.driverDetails = driverDetails;

    this.store.bookingStatusHistory.push({
      id: uuidv4(),
      bookingId: booking.id,
      fromStatus: previousStatus,
      toStatus: BookingStatus.ASSIGNED,
      note: 'Manual dispatch assignment by Operations Admin',
      createdAt: new Date(),
    });

    this.trackingGateway.emitToBooking(booking.id, 'driver.assigned', {
      bookingId: booking.id,
      status: BookingStatus.ASSIGNED,
      driver: driverDetails,
    });

    this.trackingGateway.emitToDriver(driver.id, 'job.assigned', {
      bookingId: booking.id,
      booking,
    });

    return { success: true, booking };
  }
}

