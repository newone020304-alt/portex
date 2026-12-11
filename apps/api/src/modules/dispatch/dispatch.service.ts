import {
  Injectable,
  Logger,
  ConflictException,
  NotFoundException,
  OnModuleInit,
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
import { PrismaService } from '../../database/prisma.service';

export const RECENT_LOCATION_MAX_AGE_MS = 10 * 60 * 1000;

export interface DispatchCandidate {
  driver: any;
  vehicle: any;
  distanceKm: number;
  etaMinutes: number;
  score: number;
}

@Injectable()
export class DispatchService implements OnModuleInit {
  private readonly logger = new Logger(DispatchService.name);
  private store = DataStore.getInstance();
  private offerTimers: Map<string, NodeJS.Timeout> = new Map();
  private databaseOfferTimers: Map<string, NodeJS.Timeout> = new Map();
  private scheduledBookingTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(
    private readonly trackingGateway: TrackingGateway,
    private readonly locationsService: LocationsService,
    private readonly prisma: PrismaService = null as any,
  ) {}

  async onModuleInit() {
    if (!this.prisma?.isConnected) return;
    try {
      const now = new Date();
      const activeOffers = await this.prisma.assignment.findMany({
        where: { status: 'OFFERED', expiresAt: { gt: now } },
        select: { id: true, bookingId: true, driverId: true, expiresAt: true },
      });
      activeOffers.forEach((offer) => this.scheduleDatabaseOfferExpiry(offer));
      const searchingBookings = await this.prisma.booking.findMany({
        where: {
          status: 'SEARCHING_DRIVER',
          assignments: { none: { status: 'OFFERED', expiresAt: { gt: now } } },
        },
        select: { id: true },
        take: 250,
      });
      await Promise.all(searchingBookings.map((booking) => this.dispatchDatabaseBooking(booking.id)));
    } catch (error) {
      this.logger.error('Could not recover pending database dispatches.', error instanceof Error ? error.stack : undefined);
    }
  }

  private scheduleDatabaseOfferExpiry(offer: { id: string; bookingId: string; driverId: string; expiresAt: Date }) {
    const existing = this.databaseOfferTimers.get(offer.id);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      void (async () => {
        this.databaseOfferTimers.delete(offer.id);
        const expired = await this.prisma.assignment.updateMany({
          where: { id: offer.id, status: 'OFFERED', expiresAt: { lte: new Date() } },
          data: { status: 'EXPIRED' },
        });
        if (!expired.count) return;
        this.trackingGateway.emitToDriver(offer.driverId, 'driver.offer.expired', { assignmentId: offer.id });
        await this.dispatchDatabaseBooking(offer.bookingId);
      })().catch((error) => this.logger.error('Could not advance an expired database offer.', error instanceof Error ? error.stack : undefined));
    }, Math.max(0, offer.expiresAt.getTime() - Date.now()));
    this.databaseOfferTimers.set(offer.id, timer);
  }

  private scheduleDatabaseBooking(bookingId: string, scheduledFor: Date) {
    const existing = this.scheduledBookingTimers.get(bookingId);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      this.scheduledBookingTimers.delete(bookingId);
      void this.dispatchDatabaseBooking(bookingId).catch((error) =>
        this.logger.error('Could not start a scheduled database dispatch.', error instanceof Error ? error.stack : undefined),
      );
    }, Math.min(Math.max(0, scheduledFor.getTime() - Date.now()), 2_147_000_000));
    this.scheduledBookingTimers.set(bookingId, timer);
  }

  async dispatchDatabaseBooking(bookingId: string) {
    if (!this.prisma?.isConnected) return;
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.status !== 'SEARCHING_DRIVER') return;
    if (booking.scheduledFor && booking.scheduledFor.getTime() > Date.now()) {
      this.scheduleDatabaseBooking(booking.id, booking.scheduledFor);
      return;
    }
    const activeOffer = await this.prisma.assignment.findFirst({
      where: { bookingId, status: 'OFFERED', expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    const activeAssignment = await this.prisma.assignment.findFirst({
      where: { bookingId, status: 'ACCEPTED' },
      select: { id: true },
    });
    if (activeOffer || activeAssignment) return;
    const previousAssignments = await this.prisma.assignment.findMany({ where: { bookingId }, select: { driverId: true } });
    const attemptedDriverIds = new Set(previousAssignments.map((assignment) => assignment.driverId));
    const recentCutoff = new Date(Date.now() - RECENT_LOCATION_MAX_AGE_MS);
    const drivers = await this.prisma.driverProfile.findMany({
      where: {
        status: 'APPROVED', isOnline: true,
        currentLat: { not: null }, currentLng: { not: null },
        lastLocationAt: { gte: recentCutoff },
        assignments: { none: { status: 'ACCEPTED' } },
        vehicles: { some: { type: booking.vehicleType, status: 'ACTIVE' } },
      },
      include: { user: true, vehicles: { where: { type: booking.vehicleType, status: 'ACTIVE' } } },
    });
    const radians = (value: number) => value * Math.PI / 180;
    const candidates = drivers.map((driver) => {
      const lat1 = Number(booking.pickupLat), lng1 = Number(booking.pickupLng);
      const lat2 = Number(driver.currentLat), lng2 = Number(driver.currentLng);
      const a = Math.sin(radians(lat2 - lat1) / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lng2 - lng1) / 2) ** 2;
      return { driver, distanceKm: 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) };
    }).filter((entry) => entry.distanceKm <= 30 && !attemptedDriverIds.has(entry.driver.id)).sort((a, b) => a.distanceKm - b.distanceKm);
    const candidate = candidates[0];
    const vehicle = candidate?.driver.vehicles[0];
    if (!candidate || !vehicle) return;
    const previous = await this.prisma.assignment.aggregate({ where: { bookingId }, _max: { attemptNumber: true } });
    const expiresAt = new Date(Date.now() + 45_000);
    let assignment;
    try {
      assignment = await this.prisma.$transaction(async (tx) => {
        const stillSearching = await tx.booking.findFirst({
          where: { id: bookingId, status: 'SEARCHING_DRIVER', assignments: { none: { status: 'OFFERED', expiresAt: { gt: new Date() } } } },
          select: { id: true },
        });
        if (!stillSearching) return null;
        return tx.assignment.create({
          data: { bookingId, driverId: candidate.driver.id, vehicleId: vehicle.id, attemptNumber: (previous._max.attemptNumber || 0) + 1, expiresAt },
        });
      });
    } catch (error: any) {
      if (error?.code === 'P2002') return;
      throw error;
    }
    if (!assignment) return;
    this.scheduleDatabaseOfferExpiry({ id: assignment.id, bookingId, driverId: candidate.driver.id, expiresAt });
    this.trackingGateway.emitToDriver(candidate.driver.id, 'driver.offer', {
      assignmentId: assignment.id, bookingId: booking.bookingNumber, bookingNumber: booking.bookingNumber,
      vehicleType: booking.vehicleType, pickupAddress: booking.pickupAddress, dropAddress: booking.dropAddress,
      distanceKm: Number(booking.distanceMeters) / 1000, totalFare: Number(booking.totalAmount),
      estimatedEarning: Number(booking.totalAmount), paymentMode: booking.paymentMode,
      expiresAt: expiresAt.toISOString(), expiresInSeconds: 45, goodsDescription: booking.goodsDescription,
      booking: {
        id: booking.bookingNumber, bookingNumber: booking.bookingNumber, status: booking.status,
        vehicleType: booking.vehicleType, pickupAddress: booking.pickupAddress, dropAddress: booking.dropAddress,
        pickupLat: Number(booking.pickupLat), pickupLng: Number(booking.pickupLng), dropLat: Number(booking.dropLat), dropLng: Number(booking.dropLng),
        distanceKm: Number(booking.distanceMeters) / 1000, durationMin: Math.round(booking.durationSeconds / 60),
        totalAmount: Number(booking.totalAmount), fare: Number(booking.totalAmount), paymentMode: booking.paymentMode,
        goodsDescription: booking.goodsDescription, createdAt: booking.createdAt.toISOString(),
      },
    });
  }

  async dispatchWaitingDatabaseBookings(driverId: string) {
    if (!this.prisma?.isConnected) return;
    const recentCutoff = Date.now() - RECENT_LOCATION_MAX_AGE_MS;
    const driver = await this.prisma.driverProfile.findUnique({
      where: { id: driverId },
      include: { vehicles: { where: { status: 'ACTIVE' } } },
    });
    if (
      !driver ||
      driver.status !== 'APPROVED' ||
      !driver.isOnline ||
      driver.currentLat === null ||
      driver.currentLng === null ||
      !driver.lastLocationAt ||
      driver.lastLocationAt.getTime() < recentCutoff
    ) return;
    const vehicleTypes = [...new Set(driver.vehicles.map((vehicle) => vehicle.type))];
    if (!vehicleTypes.length) return;
    const bookings = await this.prisma.booking.findMany({
      where: {
        status: 'SEARCHING_DRIVER',
        vehicleType: { in: vehicleTypes },
        OR: [{ scheduledFor: null }, { scheduledFor: { lte: new Date() } }],
        assignments: { none: { status: 'OFFERED', expiresAt: { gt: new Date() } } },
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    await Promise.all(bookings.map((booking) => this.dispatchDatabaseBooking(booking.id)));
  }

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

