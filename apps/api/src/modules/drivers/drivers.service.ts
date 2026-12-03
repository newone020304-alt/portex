import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DataStore, BookingStatus } from '../../database/data-store';
import { DispatchService } from '../dispatch/dispatch.service';
import { BookingsService } from '../bookings/bookings.service';
import { TrackingGateway } from '../tracking/tracking.gateway';
import { SettlementsService } from '../settlements/settlements.service';
import { setDriverOffline, setDriverOnline, updateDriverLocation as storeDriverLocation } from '../../lib/redis';

@Injectable()
export class DriversService {
  private readonly logger = new Logger(DriversService.name);
  private store = DataStore.getInstance();

  constructor(
    private readonly dispatchService: DispatchService,
    private readonly bookingsService: BookingsService,
    private readonly trackingGateway: TrackingGateway,
    private readonly settlementsService: SettlementsService,
  ) {}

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

  getDriverProfile(driverId?: string) {
    if (!driverId) throw new BadRequestException('Driver ID is required');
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

  getPendingOffers(driverId: string) {
    if (!driverId) throw new BadRequestException('Driver ID is required');
    const offers: any[] = [];
    for (const [id, offer] of this.store.activeOffers.entries()) {
      if (offer.candidate?.driver?.id === driverId) {
        offers.push(offer);
      }
    }
    return offers;
  }

  acceptOffer(assignmentId: string, driverId: string) {
    return this.dispatchService.acceptOffer(assignmentId, driverId);
  }

  rejectOffer(assignmentId: string, driverId: string) {
    return this.dispatchService.rejectOffer(assignmentId, driverId);
  }

  getActiveTrip(driverId: string) {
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

  updateTripStatus(
    bookingId: string,
    driverId: string,
    status: BookingStatus,
    otp?: string,
  ) {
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

  getEarnings(driverId: string) {
    return this.settlementsService.getPartnerSummary();
  }

  registerDriver(data: {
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

    const capacityMap: Record<string, number> = {
      TWO_WHEELER: 20,
      THREE_WHEELER: 500,
      THREE_WHEELER_ELECTRIC: 750,
      TATA_ACE: 750,
      PICKUP_8FT: 1250,
      TATA_407: 2500,
    };

    const newVehicle = {
      id: vehicleId,
      partnerId: partner?.id || '55555555-5555-5555-5555-555555555551',
      currentDriverId: driverId,
      registrationNumber: data.registrationNumber.toUpperCase(),
      model: data.vehicleModel || `${data.vehicleType} Cargo`,
      type: data.vehicleType,
      capacityKg: capacityMap[data.vehicleType] || 750,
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

    return this.getDriverProfile(driverId);
  }
}

