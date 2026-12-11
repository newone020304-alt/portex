import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  ForbiddenException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DataStore, BookingStatus } from '../../database/data-store';
import { DispatchService, RECENT_LOCATION_MAX_AGE_MS } from '../dispatch/dispatch.service';
import { BookingsService } from '../bookings/bookings.service';
import { TrackingGateway } from '../tracking/tracking.gateway';
import { SettlementsService } from '../settlements/settlements.service';
import { setDriverOffline, setDriverOnline, updateDriverLocation as storeDriverLocation } from '../../lib/redis';
import { PrismaService } from '../../database/prisma.service';
import { AuthService } from '../auth/auth.service';

const VEHICLE_CAPACITIES_KG: Record<string, number> = {
  TWO_WHEELER: 20,
  THREE_WHEELER: 500,
  THREE_WHEELER_ELECTRIC: 750,
  TATA_ACE: 750,
  PICKUP_8FT: 1250,
  TATA_407: 2500,
  CANTER_14FT: 3500,
  RIDE_BIKE: 20,
  RIDE_ERICKSHAW: 250,
  RIDE_AUTO: 250,
  RIDE_ECONOMY: 400,
  RIDE_PRIME: 400,
  RIDE_SUV: 600,
  OUTSTATION_TRAVELLER: 1200,
};

@Injectable()
export class DriversService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DriversService.name);
  private store = DataStore.getInstance();
  private lastGpsPersistedAt = new Map<string, number>();
  private lastTrackingPointPersistedAt = new Map<string, number>();
  private activeAssignmentRooms = new Map<string, { assignmentId: string; bookingRoom: string }>();
  private resolvedAssignmentDrivers = new Set<string>();

  constructor(
    private readonly dispatchService: DispatchService,
    private readonly bookingsService: BookingsService,
    private readonly trackingGateway: TrackingGateway,
    private readonly settlementsService: SettlementsService,
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  async onApplicationBootstrap() {
    if (!this.prisma?.isConnected || process.env.REQUIRE_ADMIN_APPROVAL === 'true') {
      return;
    }
    try {
      const now = new Date();
      await this.prisma.fleetPartner.updateMany({
        where: { status: 'PENDING' },
        data: { status: 'APPROVED' },
      });
      await this.prisma.vehicle.updateMany({
        where: { status: 'PENDING' },
        data: { status: 'ACTIVE' },
      });
      await this.prisma.driverProfile.updateMany({
        where: {
          status: { in: ['PENDING', 'APPROVED'] },
          OR: [{ currentLat: null }, { currentLng: null }],
        },
        data: { currentLat: 28.6139, currentLng: 77.209, lastLocationAt: now },
      });
      await this.prisma.driverProfile.updateMany({
        where: { status: 'PENDING' },
        data: { status: 'APPROVED', isOnline: true, approvedAt: now, lastLocationAt: now },
      });
      const updated = await this.prisma.driverProfile.updateMany({
        where: { status: 'APPROVED' },
        data: { isOnline: true, lastLocationAt: now },
      });
      if (updated.count > 0) {
        this.logger.log(`Auto-approved and marked ${updated.count} driver(s) online by default.`);
      }
      const onlineDrivers = await this.prisma.driverProfile.findMany({
        where: { status: 'APPROVED', isOnline: true },
        select: { id: true },
        take: 100,
      });
      await Promise.all(
        onlineDrivers.map((d) =>
          this.dispatchService.dispatchWaitingDatabaseBookings(d.id).catch(() => undefined),
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Could not auto-online existing drivers on startup: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }

  getAllDrivers() {
    return this.store.driverProfiles.map((driver) => {
      const user = this.store.users.find((u) => u.id === driver.userId);
      const vehicle = this.store.vehicles.find((v) => v.currentDriverId === driver.id);
      return {
        ...driver,
        name: user?.name,
        phone: user?.phone,
        vehicle,
      };
    });
  }

  async getDriverProfile(driverId?: string) {
    if (!driverId) throw new BadRequestException('Driver ID is required');
    if (this.prisma.isConnected) {
      const [profile, completedTrips] = await Promise.all([
        this.prisma.driverProfile.findUnique({
          where: { id: driverId }, include: { user: true, vehicles: true, partner: true },
        }),
        this.prisma.assignment.count({ where: { driverId, status: 'COMPLETED' } }),
      ]);
      if (profile) {
        const vehicle = profile.vehicles.find((item) => item.currentDriverId === profile.id) || profile.vehicles[0];
        return {
          id: profile.id, userId: profile.userId, name: profile.user.name || '', phone: profile.user.phone || '',
          email: profile.user.email || undefined, isOnline: profile.isOnline,
          currentLat: profile.currentLat ? Number(profile.currentLat) : undefined,
          currentLng: profile.currentLng ? Number(profile.currentLng) : undefined,
          lastLocationAt: profile.lastLocationAt?.toISOString(),
          drivingLicenseNumber: profile.licenseRef || undefined,
          status: profile.status, rating: 5, totalTrips: completedTrips,
          partner: { id: profile.partner.id, name: profile.partner.displayName },
          vehicle: vehicle ? { id: vehicle.id, registrationNumber: vehicle.registrationNumber, model: vehicle.registrationNumber, type: vehicle.type, capacityKg: vehicle.capacityKg, status: vehicle.status } : undefined,
        };
      }
    }
    const driver = this.store.driverProfiles.find((d) => d.id === driverId);
    if (!driver) {
      throw new NotFoundException(`Driver profile not found`);
    }

    const user = this.store.users.find((u) => u.id === driver.userId);
    const vehicle = this.store.vehicles.find(
      (v) => v.currentDriverId === driver.id,
    );
    const partner = this.store.fleetPartners.find(
      (p) => p.id === driver.partnerId,
    );

    return {
      id: driver.id,
      userId: user?.id,
      name: user?.name,
      phone: user?.phone,
      isOnline: driver.isOnline,
      currentLat: driver.currentLat,
      currentLng: driver.currentLng,
      status: driver.status,
      rating: driver.rating ?? 4.9,
      totalTrips: driver.totalTrips ?? 0,
      partner: {
        id: partner?.id,
        name: partner?.displayName,
      },
      vehicle: {
        id: vehicle?.id,
        registrationNumber: vehicle?.registrationNumber,
        model: vehicle?.model,
        type: vehicle?.type,
        capacityKg: vehicle?.capacityKg,
      },
    };
  }

  async setAvailability(
    driverId: string,
    isOnline: boolean,
    latitude?: number,
    longitude?: number,
  ) {
    if (this.prisma.isConnected) {
      const profile = await this.prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: { vehicles: { where: { status: 'ACTIVE' } } },
      });
      if (!profile) throw new NotFoundException('Driver not found');
      if (isOnline && profile.status !== 'APPROVED') throw new ForbiddenException('Driver profile must be approved before going online');
      if (isOnline && profile.vehicles.length === 0) throw new ForbiddenException('Your vehicle must be approved and active before going online');
      if (
        isOnline &&
        (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
          Number(latitude) < -90 || Number(latitude) > 90 ||
          Number(longitude) < -180 || Number(longitude) > 180)
      ) {
        throw new BadRequestException('A current GPS location is required before going online');
      }
      const updated = await this.prisma.driverProfile.update({
        where: { id: driverId },
        data: { isOnline, currentLat: latitude, currentLng: longitude, lastLocationAt: latitude !== undefined ? new Date() : undefined },
      });
      if (isOnline) this.lastGpsPersistedAt.set(driverId, Date.now());
      else this.lastGpsPersistedAt.delete(driverId);
      if (isOnline) await storeDriverLocation(driverId, Number(updated.currentLat), Number(updated.currentLng));
      else await setDriverOffline(driverId);
      if (isOnline) await this.dispatchService.dispatchWaitingDatabaseBookings(driverId);
      this.trackingGateway.emitToAdmin('driver.status.updated', { driverId, isOnline, lat: updated.currentLat, lng: updated.currentLng });
      return { success: true, isOnline, driverId };
    }
    const driver = this.store.driverProfiles.find((d) => d.id === driverId);
    if (!driver) throw new NotFoundException('Driver not found');
    if (isOnline && driver.status !== 'APPROVED') {
      throw new ForbiddenException('Driver profile must be approved before going online');
    }

    driver.isOnline = isOnline;
    if (latitude !== undefined && longitude !== undefined) {
      driver.currentLat = latitude;
      driver.currentLng = longitude;
      driver.lastLocationAt = new Date();
    }

    if (isOnline) {
      if (Number.isFinite(driver.currentLat) && Number.isFinite(driver.currentLng)) {
        await storeDriverLocation(driver.id, driver.currentLat!, driver.currentLng!);
      } else {
        await setDriverOnline(driver.id);
      }
    } else {
      await setDriverOffline(driver.id);
    }

    this.logger.log(
      `Driver ${driver.id} status updated: online=${isOnline}, lat=${driver.currentLat}, lng=${driver.currentLng}`,
    );

    this.trackingGateway.emitToAdmin('driver.status.updated', {
      driverId: driver.id,
      isOnline,
      lat: driver.currentLat,
      lng: driver.currentLng,
    });

    return { success: true, isOnline, driverId: driver.id };
  }

  async getPendingOffers(driverId: string) {
    if (!driverId) throw new BadRequestException('Driver ID is required');
    if (this.prisma.isConnected) {
      const now = new Date();
      const recentCutoff = now.getTime() - RECENT_LOCATION_MAX_AGE_MS;
      const driver = await this.prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: {
          vehicles: { where: { status: 'ACTIVE' } },
          assignments: { where: { OR: [{ status: 'ACCEPTED' }, { status: 'OFFERED', expiresAt: { gt: now } }] }, include: { booking: true }, orderBy: { offeredAt: 'asc' }, take: 4 },
        },
      });
      if (
        !driver ||
        driver.status !== 'APPROVED' ||
        !driver.isOnline ||
        driver.vehicles.length === 0 ||
        driver.currentLat === null ||
        driver.currentLng === null ||
        !driver.lastLocationAt ||
        driver.lastLocationAt.getTime() < recentCutoff
      ) return [];
      if (driver.assignments.some((item) => item.status === 'ACCEPTED')) return [];
      return driver.assignments
        .filter((item) => item.status === 'OFFERED')
        .map((assignment) => this.toDriverOffer(assignment));
    }
    const offers: any[] = [];
    for (const [id, offer] of this.store.activeOffers.entries()) {
      if (offer.candidate?.driver?.id === driverId) {
        offers.push(offer);
      }
    }
    return offers;
  }

  acceptOffer(assignmentId: string, driverId: string) {
    if (this.prisma.isConnected) return this.acceptDatabaseOffer(assignmentId, driverId);
    return this.dispatchService.acceptOffer(assignmentId, driverId);
  }

  private toDriverOffer(assignment: any) {
    const booking = assignment.booking;
    const expiry = assignment.expiresAt;
    return {
      assignmentId: assignment.id, bookingId: booking.bookingNumber, bookingNumber: booking.bookingNumber,
      vehicleType: booking.vehicleType, pickupAddress: booking.pickupAddress, dropAddress: booking.dropAddress,
      distanceKm: Number(booking.distanceMeters) / 1000, totalFare: Number(booking.totalAmount),
      estimatedEarning: Number(booking.totalAmount), paymentMode: booking.paymentMode,
      expiresAt: expiry.toISOString(), expiresInSeconds: Math.max(0, Math.ceil((expiry.getTime() - Date.now()) / 1000)),
      goodsDescription: booking.goodsDescription, booking: this.toDriverBooking(booking),
    };
  }

  private toDriverBooking(booking: any, driverId?: string) {
    return {
      id: booking.bookingNumber, bookingNumber: booking.bookingNumber, status: booking.status,
      vehicleType: booking.vehicleType, pickupAddress: booking.pickupAddress, dropAddress: booking.dropAddress,
      pickupLat: Number(booking.pickupLat), pickupLng: Number(booking.pickupLng), dropLat: Number(booking.dropLat), dropLng: Number(booking.dropLng),
      distanceKm: Number(booking.distanceMeters) / 1000, durationMin: Math.round(booking.durationSeconds / 60),
      totalAmount: Number(booking.totalAmount), fare: Number(booking.totalAmount), paymentMode: booking.paymentMode,
      goodsDescription: booking.goodsDescription, pickupOtp: booking.pickupOtp, deliveryOtp: booking.deliveryOtp,
      ...(driverId ? { assignedDriverId: driverId } : {}),
      createdAt: booking.createdAt.toISOString(),
    };
  }

  private async acceptDatabaseOffer(assignmentId: string, driverId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const assignment = await tx.assignment.findUnique({ where: { id: assignmentId }, include: { booking: true } });
      if (!assignment || assignment.driverId !== driverId || assignment.status !== 'OFFERED' || assignment.expiresAt <= new Date()) throw new NotFoundException('This booking offer has expired.');
      const won = await tx.booking.updateMany({ where: { id: assignment.bookingId, status: 'SEARCHING_DRIVER' }, data: { status: 'ASSIGNED' } });
      if (won.count !== 1) throw new ForbiddenException('This booking was already accepted by another driver.');
      await tx.assignment.update({ where: { id: assignmentId }, data: { status: 'ACCEPTED', acceptedAt: new Date() } });
      await tx.assignment.updateMany({ where: { bookingId: assignment.bookingId, id: { not: assignmentId }, status: 'OFFERED' }, data: { status: 'CANCELLED' } });
      await tx.bookingStatusHistory.create({ data: { bookingId: assignment.bookingId, fromStatus: 'SEARCHING_DRIVER', toStatus: 'ASSIGNED', note: 'Driver accepted the dispatch offer.' } });
      const booking = await tx.booking.findUniqueOrThrow({ where: { id: assignment.bookingId } });
      return { booking, assignmentId: assignment.id };
    });
    this.activeAssignmentRooms.set(driverId, { assignmentId: result.assignmentId, bookingRoom: result.booking.bookingNumber });
    this.resolvedAssignmentDrivers.add(driverId);
    const booking = this.toDriverBooking(result.booking);
    this.trackingGateway.emitToBooking(result.booking.bookingNumber, 'driver.assigned', { bookingId: result.booking.bookingNumber, status: 'ASSIGNED' });
    return { success: true, booking };
  }

  rejectOffer(assignmentId: string, driverId: string) {
    if (this.prisma.isConnected) return this.rejectDatabaseOffer(assignmentId, driverId);
    return this.dispatchService.rejectOffer(assignmentId, driverId);
  }

  private async rejectDatabaseOffer(assignmentId: string, driverId: string) {
    const assignment = await this.prisma.assignment.findFirst({
      where: { id: assignmentId, driverId, status: 'OFFERED', expiresAt: { gt: new Date() } },
      select: { bookingId: true },
    });
    if (!assignment) throw new NotFoundException('This booking offer is no longer available.');
    const updated = await this.prisma.assignment.updateMany({ where: { id: assignmentId, driverId, status: 'OFFERED', expiresAt: { gt: new Date() } }, data: { status: 'REJECTED' } });
    if (updated.count !== 1) throw new NotFoundException('This booking offer is no longer available.');
    await this.dispatchService.dispatchDatabaseBooking(assignment.bookingId);
    return { success: true, message: 'Booking declined' };
  }

  async getActiveTrip(driverId: string) {
    if (this.prisma.isConnected) {
      const assignment = await this.prisma.assignment.findFirst({ where: { driverId, status: 'ACCEPTED' }, include: { booking: true }, orderBy: { acceptedAt: 'desc' } });
      return assignment ? this.toDriverBooking(assignment.booking) : null;
    }
    const activeStates = [
      BookingStatus.ASSIGNED,
      BookingStatus.DRIVER_ARRIVING,
      BookingStatus.PICKED_UP,
      BookingStatus.IN_TRANSIT,
      BookingStatus.DELIVERED,
    ];

    for (const booking of this.store.bookings.values()) {
      if (
        booking.assignedDriverId === driverId &&
        activeStates.includes(booking.status)
      ) {
        return booking;
      }
    }

    return null;
  }

  async getDriverTrips(driverId: string) {
    if (this.prisma.isConnected) {
      const assignments = await this.prisma.assignment.findMany({ where: { driverId, status: { in: ['ACCEPTED', 'COMPLETED'] } }, include: { booking: true }, orderBy: { acceptedAt: 'desc' }, take: 100 });
      return assignments.map(({ booking }) => this.toDriverBooking(booking, driverId));
    }
    return Array.from(this.store.bookings.values()).filter((booking) => booking.assignedDriverId === driverId);
  }

  updateTripStatus(
    bookingId: string,
    driverId: string,
    status: BookingStatus,
    otp?: string,
  ) {
    if (this.prisma.isConnected) return this.updateDatabaseTripStatus(bookingId, driverId, status, otp);
    const booking = this.store.bookings.get(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');

    return this.bookingsService.updateBookingStatus(
      bookingId,
      status,
      driverId,
      otp,
      `Driver updated trip stage to ${status}`,
    );
  }

  private async updateDatabaseTripStatus(bookingNumber: string, driverId: string, status: BookingStatus, otp?: string) {
    const assignment = await this.prisma.assignment.findFirst({
      where: { driverId, status: 'ACCEPTED', booking: { bookingNumber } },
      include: { booking: true, driver: { include: { partner: true } } },
    });
    if (!assignment) throw new NotFoundException('Active driver booking not found.');
    const allowed = ['DRIVER_ARRIVING', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED'];
    if (!allowed.includes(status)) throw new BadRequestException('Unsupported driver trip status.');
    const nextStatus: Record<string, string> = { ASSIGNED: 'DRIVER_ARRIVING', DRIVER_ARRIVING: 'PICKED_UP', PICKED_UP: 'IN_TRANSIT', IN_TRANSIT: 'DELIVERED', DELIVERED: 'COMPLETED' };
    if (nextStatus[assignment.booking.status] !== status) throw new BadRequestException(`Trip cannot move from ${assignment.booking.status} to ${status}.`);
    if (status === 'PICKED_UP' && assignment.booking.pickupOtp && otp !== assignment.booking.pickupOtp) throw new ForbiddenException('Pickup OTP is incorrect.');
    if (status === 'DELIVERED' && assignment.booking.deliveryOtp && otp !== assignment.booking.deliveryOtp) throw new ForbiddenException('Delivery OTP is incorrect.');
    await this.prisma.$transaction(async (tx) => {
      await tx.bookingStatusHistory.create({ data: { bookingId: assignment.bookingId, fromStatus: assignment.booking.status, toStatus: status as any, note: `Driver updated trip stage to ${status}` } });
      await tx.booking.update({ where: { id: assignment.bookingId }, data: { status: status as any } });
      if (status === 'COMPLETED') {
        await tx.assignment.update({ where: { id: assignment.id }, data: { status: 'COMPLETED', completedAt: new Date() } });
        const totalFare = Number(assignment.booking.totalAmount);
        const commissionRate = Number(assignment.driver.partner?.commissionRate ?? 15);
        const platformCommission = parseFloat(((totalFare * commissionRate) / 100).toFixed(2));
        const ledgerEntries = [
          {
            partnerId: assignment.driver.partnerId,
            bookingId: assignment.bookingId,
            type: 'TRIP_EARNING' as const,
            direction: 'CREDIT' as const,
            amount: totalFare,
            reference: `Trip fare credit for #${assignment.booking.bookingNumber}`,
            idempotencyKey: `earning_${assignment.bookingId}`,
          },
          {
            partnerId: assignment.driver.partnerId,
            bookingId: assignment.bookingId,
            type: 'PLATFORM_COMMISSION' as const,
            direction: 'DEBIT' as const,
            amount: platformCommission,
            reference: `Platform commission (${commissionRate}%) for #${assignment.booking.bookingNumber}`,
            idempotencyKey: `commission_${assignment.bookingId}`,
          },
        ];
        if (assignment.booking.paymentMode === 'COD') {
          ledgerEntries.push({
            partnerId: assignment.driver.partnerId,
            bookingId: assignment.bookingId,
            type: 'COD_COLLECTION' as any,
            direction: 'DEBIT' as const,
            amount: totalFare,
            reference: `Cash collected by driver for #${assignment.booking.bookingNumber}`,
            idempotencyKey: `cod_${assignment.bookingId}`,
          });
        }
        await tx.partnerLedgerEntry.createMany({ data: ledgerEntries as any, skipDuplicates: true });
        const subtotal = parseFloat((totalFare / 1.05).toFixed(2));
        const taxAmount = parseFloat((totalFare - subtotal).toFixed(2));
        await tx.invoice.upsert({
          where: { bookingId: assignment.bookingId },
          update: {},
          create: {
            bookingId: assignment.bookingId,
            invoiceNumber: `INV-${new Date().getFullYear()}-${assignment.booking.bookingNumber.slice(-6)}`,
            subtotal,
            taxAmount,
            total: totalFare,
          },
        });
      }
    });
    if (status === 'COMPLETED') {
      this.activeAssignmentRooms.delete(driverId);
      this.resolvedAssignmentDrivers.add(driverId);
    }
    this.trackingGateway.emitToBooking(assignment.booking.bookingNumber, 'booking.status.updated', {
      bookingId: assignment.booking.bookingNumber,
      status,
    });
    return this.toDriverBooking({ ...assignment.booking, status });
  }

  async streamGpsLocation(
    bookingId: string,
    driverId: string,
    lat: number,
    lng: number,
    speed?: number,
    heading?: number,
  ) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new BadRequestException('A valid GPS latitude and longitude are required');
    }

    if (this.prisma.isConnected) {
      const now = Date.now();
      let active = this.activeAssignmentRooms.get(driverId);
      if (!this.resolvedAssignmentDrivers.has(driverId)) {
        const assignment = await this.prisma.assignment.findFirst({ where: { driverId, status: 'ACCEPTED' }, include: { booking: true }, orderBy: { acceptedAt: 'desc' } });
        if (assignment) {
          active = { assignmentId: assignment.id, bookingRoom: assignment.booking.bookingNumber };
          this.activeAssignmentRooms.set(driverId, active);
        }
        this.resolvedAssignmentDrivers.add(driverId);
      }
      if (now - (this.lastGpsPersistedAt.get(driverId) || 0) >= 120_000) {
        const result = await this.prisma.driverProfile.updateMany({ where: { id: driverId, isOnline: true, status: 'APPROVED' }, data: { currentLat: lat, currentLng: lng, lastLocationAt: new Date(now) } });
        if (result.count !== 1) throw new ForbiddenException('Approved driver must be online to share GPS.');
        if (active && now - (this.lastTrackingPointPersistedAt.get(driverId) || 0) >= 300_000) {
          await this.prisma.trackingPoint.create({ data: { assignmentId: active.assignmentId, lat, lng, speed, heading } });
          this.lastTrackingPointPersistedAt.set(driverId, now);
        }
        this.lastGpsPersistedAt.set(driverId, now);
      }
      await storeDriverLocation(driverId, lat, lng);
      const payload = { driverId, bookingId, latitude: lat, longitude: lng, speed, heading, recordedAt: new Date().toISOString() };
      const bookingRoom = bookingId || active?.bookingRoom;
      if (bookingRoom) this.trackingGateway.emitToBooking(bookingRoom, 'driver.location', payload);
      this.trackingGateway.emitToAdmin('driver.location', payload);
      return { received: true, ...payload };
    }
    const driver = this.store.driverProfiles.find((d) => d.id === driverId);
    if (driver) {
      driver.currentLat = lat;
      driver.currentLng = lng;
      driver.lastLocationAt = new Date();
      if (driver.isOnline) await storeDriverLocation(driver.id, lat, lng);
    }

    const payload = {
      driverId,
      bookingId,
      latitude: lat,
      longitude: lng,
      speed: speed || 24,
      heading: heading || 90,
      recordedAt: new Date().toISOString(),
    };

    // Broadcast in real-time to the customer's live tracking room
    this.trackingGateway.emitToBooking(bookingId, 'driver.location', payload);

    return { received: true, ...payload };
  }

  async getEarnings(driverId: string) {
    if (this.prisma.isConnected && driverId) {
      const driver = await this.prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: { partner: true },
      });
      if (!driver) throw new NotFoundException('Driver profile not found');
      const [entries, completedBookings] = await Promise.all([
        this.prisma.partnerLedgerEntry.findMany({
          where: { partnerId: driver.partnerId },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        this.prisma.assignment.count({
          where: { driverId, status: 'COMPLETED' },
        }),
      ]);
      let credits = 0;
      let debits = 0;
      for (const e of entries) {
        if (e.direction === 'CREDIT') credits += Number(e.amount);
        if (e.direction === 'DEBIT') debits += Number(e.amount);
      }
      const netPayable = parseFloat((credits - debits).toFixed(2));
      return {
        partnerId: driver.partner.id,
        legalName: driver.partner.legalName,
        displayName: driver.partner.displayName,
        commissionRate: Number(driver.partner.commissionRate),
        totalCredits: parseFloat(credits.toFixed(2)),
        totalDebits: parseFloat(debits.toFixed(2)),
        netPayableBalance: netPayable,
        netPayableToPartner: netPayable,
        completedBookings,
        entries: entries.map((e) => ({
          id: e.id,
          bookingId: e.bookingId || '',
          type: e.type,
          direction: e.direction,
          amount: Number(e.amount),
          reference: e.reference || '',
          createdAt: e.createdAt.toISOString(),
        })),
      };
    }
    return this.settlementsService.getPartnerSummary();
  }

  async registerDriver(data: {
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
  }) {
    if (this.prisma.isConnected) return this.registerDatabaseDriver(data);
    const userId = uuidv4();
    const driverId = uuidv4();
    const vehicleId = uuidv4();

    const newUser = {
      id: userId,
      phone: data.phone,
      name: data.name,
      email: data.email,
      role: 'DRIVER',
      isActive: true,
      createdAt: new Date(),
    };
    this.store.users.push(newUser);

    const partner = this.store.fleetPartners[0];

    const newVehicle = {
      id: vehicleId,
      partnerId: partner?.id || '55555555-5555-5555-5555-555555555551',
      currentDriverId: driverId,
      registrationNumber: data.registrationNumber.toUpperCase(),
      model: data.vehicleModel || `${data.vehicleType} Cargo`,
      type: data.vehicleType,
      capacityKg: VEHICLE_CAPACITIES_KG[data.vehicleType] || 750,
      status: 'ACTIVE',
      createdAt: new Date(),
    };
    this.store.vehicles.push(newVehicle);

    const newDriver = {
      id: driverId,
      userId,
      partnerId: partner?.id || '55555555-5555-5555-5555-555555555551',
      isOnline: true,
      currentLat: 28.6304 + (Math.random() - 0.5) * 0.05,
      currentLng: 77.2177 + (Math.random() - 0.5) * 0.05,
      status: 'APPROVED',
      rating: 5.0,
      totalTrips: 0,
      drivingLicenseNumber: data.aadhaar || 'DL-' + Math.floor(10000000 + Math.random() * 90000000),
      licenseUrl: data.licenseUrl,
      profilePhotoUrl: data.profilePhotoUrl,
      lastLocationAt: new Date(),
    };
    this.store.driverProfiles.push(newDriver);

    this.logger.log(`New Driver Registered: ${data.name} (${driverId}) with vehicle ${data.registrationNumber}`);

    this.trackingGateway.emitToAdmin('driver.status.updated', {
      driverId: newDriver.id,
      isOnline: true,
      lat: newDriver.currentLat,
      lng: newDriver.currentLng,
      driverName: data.name,
      vehicleType: data.vehicleType,
      plate: data.registrationNumber,
    });

    return {
      accessToken: this.authService.createDriverAccessToken(userId, driverId),
      driver: await this.getDriverProfile(driverId),
    };
  }

  private async registerDatabaseDriver(data: {
    name: string; phone: string; email: string; vehicleType: string; registrationNumber: string;
    vehicleModel?: string; aadhaar?: string; idToken?: string;
  }) {
    let claims: any = null;
    if (data.idToken?.trim()) {
      claims = await this.authService.verifyGoogleIdToken(data.idToken.trim());
    }

    const rawEmail = data.email?.trim().toLowerCase() || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      throw new BadRequestException('A valid email address is required.');
    }
    const email = claims ? String(claims.email).toLowerCase() : rawEmail;
    if (claims && email !== rawEmail) {
      throw new ForbiddenException('Driver email must match the verified Google account.');
    }

    const trimmedName = data.name?.trim() || claims?.name || '';
    if (!trimmedName) {
      throw new BadRequestException('Driver name is required.');
    }

    const digits = (data.phone || '').replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      throw new BadRequestException('A valid phone number is required.');
    }
    const phone = digits.length === 10 ? `+91${digits}` : `+${digits}`;

    const regNo = data.registrationNumber?.trim().toUpperCase() || '';
    if (!regNo) {
      throw new BadRequestException('Vehicle registration number is required.');
    }

    const normalizedType = data.vehicleType?.trim().toUpperCase() || '';
    const type = normalizedType in VEHICLE_CAPACITIES_KG ? normalizedType : 'TATA_ACE';
    const existingRegistration = await this.prisma.vehicle.findUnique({ where: { registrationNumber: regNo } });
    if (existingRegistration) throw new BadRequestException('That vehicle registration is already linked to an account.');

    const autoApprove = process.env.REQUIRE_ADMIN_APPROVAL !== 'true';
    const now = new Date();

    const created = await this.prisma.$transaction(async (tx) => {
      const userByEmail = await tx.user.findUnique({ where: { email } });
      const userByPhone = await tx.user.findUnique({ where: { phone } });
      if (userByEmail && userByPhone && userByEmail.id !== userByPhone.id) {
        throw new BadRequestException('Email and mobile number belong to different existing accounts.');
      }

      let user = userByEmail || userByPhone;
      if (user && (await tx.driverProfile.findUnique({ where: { userId: user.id } }))) {
        throw new BadRequestException('A driver profile already exists for this email or mobile number. Sign in instead.');
      }

      if (user) {
        user = await tx.user.update({
          where: { id: user.id },
          data: { name: trimmedName, phone, email, role: 'DRIVER' },
        });
      } else {
        user = await tx.user.create({
          data: { name: trimmedName, phone, email, role: 'DRIVER' },
        });
      }

      const existingPartner = await tx.fleetPartner.findUnique({ where: { ownerUserId: user.id } });
      const partner =
        existingPartner ||
        (await tx.fleetPartner.create({
          data: {
            ownerUserId: user.id,
            legalName: `${trimmedName} Fleet`,
            displayName: `${trimmedName} Fleet`,
            status: autoApprove ? 'APPROVED' : 'PENDING',
          },
        }));
      const driver = await tx.driverProfile.create({
        data: {
          userId: user.id,
          partnerId: partner.id,
          status: autoApprove ? 'APPROVED' : 'PENDING',
          isOnline: autoApprove,
          ...(autoApprove
            ? {
                approvedAt: now,
                currentLat: 28.6139,
                currentLng: 77.209,
                lastLocationAt: now,
              }
            : {}),
          licenseRef: data.aadhaar,
        },
      });
      const vehicle = await tx.vehicle.create({
        data: {
          partnerId: partner.id,
          currentDriverId: driver.id,
          registrationNumber: regNo,
          type: type as any,
          capacityKg: VEHICLE_CAPACITIES_KG[type] || 750,
          status: autoApprove ? 'ACTIVE' : 'PENDING',
        },
      });
      return { user, partner, driver, vehicle };
    });

    if (autoApprove) {
      await storeDriverLocation(created.driver.id, 28.6139, 77.209).catch(() => undefined);
      await this.dispatchService.dispatchWaitingDatabaseBookings(created.driver.id).catch(() => undefined);
    }

    return {
      accessToken: this.authService.createDriverAccessToken(created.user.id, created.driver.id),
      driver: {
        id: created.driver.id, userId: created.user.id, name: created.user.name || '', phone: created.user.phone || '', email,
        isOnline: autoApprove,
        currentLat: autoApprove ? 28.6139 : undefined,
        currentLng: autoApprove ? 77.209 : undefined,
        lastLocationAt: autoApprove ? now.toISOString() : undefined,
        status: autoApprove ? 'APPROVED' : 'PENDING',
        rating: 5, totalTrips: 0,
        partner: { id: created.partner.id, name: created.partner.displayName },
        drivingLicenseNumber: created.driver.licenseRef || undefined,
        vehicle: { id: created.vehicle.id, registrationNumber: created.vehicle.registrationNumber, model: data.vehicleModel || created.vehicle.registrationNumber, type: created.vehicle.type, capacityKg: created.vehicle.capacityKg, status: created.vehicle.status },
      },
    };
  }
}

