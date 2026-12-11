import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataStore, BookingStatus } from '../../database/data-store';
import { PrismaService } from '../../database/prisma.service';
import { setDriverOffline } from '../../lib/redis';
import { DispatchService } from '../dispatch/dispatch.service';
import { SettlementsService } from '../settlements/settlements.service';
import { TrackingGateway } from '../tracking/tracking.gateway';

export type DriverReviewAction = 'APPROVE' | 'REJECT' | 'SUSPEND';

@Injectable()
export class AdminService {
  private store = DataStore.getInstance();

  constructor(
    private readonly dispatchService: DispatchService,
    private readonly settlementsService: SettlementsService,
    private readonly prisma: PrismaService,
    private readonly trackingGateway: TrackingGateway,
  ) {}

  async getDashboardMetrics() {
    if (this.prisma?.isConnected) {
      const activeStatuses = [
        'SEARCHING_DRIVER',
        'ASSIGNED',
        'DRIVER_ARRIVING',
        'PICKED_UP',
        'IN_TRANSIT',
      ] as const;

      const [
        totalBookings,
        completedAggregate,
        activeBookings,
        recentBookings,
        driverRows,
        totalVehiclesCount,
      ] = await Promise.all([
        this.prisma.booking.count(),
        this.prisma.booking.aggregate({
          where: { status: 'COMPLETED' },
          _count: true,
          _sum: { totalAmount: true },
        }),
        this.prisma.booking.findMany({
          where: { status: { in: [...activeStatuses] } },
          include: {
            assignments: {
              where: { status: 'ACCEPTED' },
              include: {
                driver: { include: { user: true } },
                vehicle: true,
              },
              take: 1,
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        this.prisma.booking.findMany({
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        this.prisma.driverProfile.findMany({
          include: { user: true, partner: true, vehicles: true },
          orderBy: { createdAt: 'desc' },
          take: 200,
        }),
        this.prisma.vehicle.count(),
      ]);

      const totalRevenue = Number(completedAggregate._sum.totalAmount || 0);
      const platformCommission = totalRevenue * 0.15;
      const onlineDriversCount = driverRows.filter((d) => d.isOnline).length;
      const pendingDriversCount = driverRows.filter((d) => d.status === 'PENDING').length;
      const totalDriversCount = driverRows.length;

      const sortedDrivers = [...driverRows].sort((a, b) => {
        if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
        if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      return {
        dataSource: 'POSTGRESQL',
        overview: {
          totalBookings,
          activeTripsCount: activeBookings.length,
          completedTripsCount: completedAggregate._count,
          totalRevenue: parseFloat(totalRevenue.toFixed(2)),
          platformCommission: parseFloat(platformCommission.toFixed(2)),
          onlineDriversCount,
          pendingDriversCount,
          totalDriversCount,
          totalVehiclesCount,
          fleetUtilizationRate: `${
            totalDriversCount > 0
              ? Math.round((activeBookings.length / totalDriversCount) * 100)
              : 0
          }%`,
        },
        activeTrips: activeBookings.map((b) => {
          const accepted = b.assignments[0];
          return {
            id: b.bookingNumber,
            bookingId: b.id,
            bookingNumber: b.bookingNumber,
            status: b.status,
            vehicleType: b.vehicleType,
            pickupAddress: b.pickupAddress,
            dropAddress: b.dropAddress,
            totalAmount: Number(b.totalAmount),
            paymentMode: b.paymentMode,
            assignedDriver: accepted
              ? {
                  id: accepted.driver.id,
                  name: accepted.driver.user?.name || 'Driver',
                  phone: accepted.driver.user?.phone || '',
                  vehicle: accepted.vehicle
                    ? {
                        registrationNumber: accepted.vehicle.registrationNumber,
                        type: accepted.vehicle.type,
                      }
                    : null,
                }
              : null,
            createdAt: b.createdAt.toISOString(),
          };
        }),
        recentBookings: recentBookings.map((b) => ({
          ...b,
          id: b.bookingNumber,
          totalAmount: Number(b.totalAmount),
          pickupLat: Number(b.pickupLat),
          pickupLng: Number(b.pickupLng),
          dropLat: Number(b.dropLat),
          dropLng: Number(b.dropLng),
        })),
        drivers: sortedDrivers.map((d) => {
          const v =
            d.vehicles.find((veh) => veh.currentDriverId === d.id) || d.vehicles[0];
          return {
            id: d.id,
            userId: d.userId,
            name: d.user?.name || 'Driver',
            phone: d.user?.phone || '',
            email: d.user?.email || '',
            isOnline: d.isOnline,
            status: d.status,
            licenseRef: d.licenseRef || '',
            approvedAt: d.approvedAt?.toISOString() || null,
            lastLocationAt: d.lastLocationAt?.toISOString() || null,
            currentLat: d.currentLat ? Number(d.currentLat) : null,
            currentLng: d.currentLng ? Number(d.currentLng) : null,
            partner: d.partner
              ? {
                  id: d.partner.id,
                  name: d.partner.displayName,
                  status: d.partner.status,
                }
              : null,
            vehicleDetails: v
              ? {
                  id: v.id,
                  registrationNumber: v.registrationNumber,
                  type: v.type,
                  status: v.status,
                  capacityKg: v.capacityKg,
                }
              : null,
            vehicleStatus: v?.status || 'NONE',
            vehicle: v ? `${v.type} (${v.registrationNumber})` : 'Unassigned',
            createdAt: d.createdAt.toISOString(),
          };
        }),
      };
    }

    const allBookings = Array.from(this.store.bookings.values());
    const totalBookings = allBookings.length;
    const activeTrips = allBookings.filter((b) =>
      [
        BookingStatus.SEARCHING_DRIVER,
        BookingStatus.ASSIGNED,
        BookingStatus.DRIVER_ARRIVING,
        BookingStatus.PICKED_UP,
        BookingStatus.IN_TRANSIT,
      ].includes(b.status),
    );
    const completedTrips = allBookings.filter(
      (b) => b.status === BookingStatus.COMPLETED,
    );

    const totalRevenue = completedTrips.reduce(
      (acc, b) => acc + Number(b.totalAmount),
      0,
    );
    const platformCommission = completedTrips.reduce(
      (acc, b) => acc + Number(b.totalAmount) * 0.15,
      0,
    );

    const onlineDrivers = this.store.driverProfiles.filter((d) => d.isOnline);
    const pendingDrivers = this.store.driverProfiles.filter(
      (d) => d.status === 'PENDING',
    );
    const totalDrivers = this.store.driverProfiles.length;
    const totalVehicles = this.store.vehicles.length;

    return {
      dataSource: 'IN_MEMORY',
      overview: {
        totalBookings,
        activeTripsCount: activeTrips.length,
        completedTripsCount: completedTrips.length,
        totalRevenue: parseFloat(totalRevenue.toFixed(2)),
        platformCommission: parseFloat(platformCommission.toFixed(2)),
        onlineDriversCount: onlineDrivers.length,
        pendingDriversCount: pendingDrivers.length,
        totalDriversCount: totalDrivers,
        totalVehiclesCount: totalVehicles,
        fleetUtilizationRate: `${
          totalDrivers > 0
            ? Math.round((activeTrips.length / totalDrivers) * 100)
            : 0
        }%`,
      },
      activeTrips: activeTrips.map((b) => ({
        id: b.id,
        bookingNumber: b.bookingNumber,
        status: b.status,
        vehicleType: b.vehicleType,
        pickupAddress: b.pickupAddress,
        dropAddress: b.dropAddress,
        totalAmount: b.totalAmount,
        paymentMode: b.paymentMode,
        assignedDriver: b.driverDetails || null,
        createdAt: b.createdAt,
      })),
      recentBookings: allBookings.slice(-10).reverse(),
      drivers: this.store.driverProfiles.map((d) => {
        const u = this.store.users.find((user) => user.id === d.userId);
        const v = this.store.vehicles.find((veh) => veh.currentDriverId === d.id);
        return {
          id: d.id,
          userId: d.userId,
          name: u?.name,
          phone: u?.phone,
          email: u?.email || '',
          isOnline: d.isOnline,
          status: d.status,
          licenseRef: d.drivingLicenseNumber || '',
          lastLocationAt: d.lastLocationAt ? new Date(d.lastLocationAt).toISOString() : null,
          vehicleDetails: v
            ? {
                id: v.id,
                registrationNumber: v.registrationNumber,
                type: v.type,
                status: v.status,
                capacityKg: v.capacityKg,
              }
            : null,
          vehicleStatus: v?.status || 'NONE',
          vehicle: v ? `${v.type} (${v.registrationNumber})` : 'Unassigned',
        };
      }),
    };
  }

  async reviewDriver(driverId: string, action: DriverReviewAction) {
    if (!driverId?.trim()) {
      throw new BadRequestException('Driver ID is required.');
    }

    if (this.prisma?.isConnected) {
      const targetDriverStatus =
        action === 'APPROVE'
          ? 'APPROVED'
          : action === 'REJECT'
            ? 'REJECTED'
            : 'SUSPENDED';
      const targetVehicleStatus = action === 'APPROVE' ? 'ACTIVE' : 'INACTIVE';

      const updated = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.driverProfile.findUnique({
          where: { id: driverId },
          include: { user: true, partner: true, vehicles: true },
        });
        if (!existing) {
          throw new NotFoundException('Driver profile not found.');
        }

        const profile = await tx.driverProfile.update({
          where: { id: driverId },
          data: {
            status: targetDriverStatus,
            ...(action === 'APPROVE'
              ? { approvedAt: new Date() }
              : { isOnline: false }),
          },
          include: { user: true, partner: true },
        });

        if (action === 'APPROVE' && existing.partner.status !== 'APPROVED') {
          await tx.fleetPartner.update({
            where: { id: existing.partnerId },
            data: { status: 'APPROVED' },
          });
        }

        await tx.vehicle.updateMany({
          where: { currentDriverId: driverId },
          data: { status: targetVehicleStatus },
        });

        const vehicles = await tx.vehicle.findMany({
          where: { currentDriverId: driverId },
        });

        return { profile, vehicles };
      });

      if (action !== 'APPROVE') {
        await setDriverOffline(driverId);
      }

      const primaryVehicle = updated.vehicles[0];
      const payload = {
        driverId,
        status: updated.profile.status,
        isOnline: updated.profile.isOnline,
        vehicleStatus: primaryVehicle?.status || targetVehicleStatus,
      };
      this.trackingGateway.emitToDriver(driverId, 'driver.status.updated', payload);
      this.trackingGateway.emitToAdmin('driver.status.updated', payload);

      return {
        success: true,
        driver: {
          id: updated.profile.id,
          name: updated.profile.user?.name || '',
          status: updated.profile.status,
          isOnline: updated.profile.isOnline,
          vehicleStatus: primaryVehicle?.status || targetVehicleStatus,
        },
      };
    }

    const driver = this.store.driverProfiles.find((d) => d.id === driverId);
    if (!driver) throw new NotFoundException('Driver profile not found.');

    driver.status =
      action === 'APPROVE'
        ? 'APPROVED'
        : action === 'REJECT'
          ? 'REJECTED'
          : 'SUSPENDED';
    if (action !== 'APPROVE') {
      driver.isOnline = false;
      await setDriverOffline(driverId);
    }

    const vehicle = this.store.vehicles.find((v) => v.currentDriverId === driverId);
    if (vehicle) {
      vehicle.status = action === 'APPROVE' ? 'ACTIVE' : 'INACTIVE';
    }

    const payload = {
      driverId,
      status: driver.status,
      isOnline: driver.isOnline,
      vehicleStatus: vehicle?.status || (action === 'APPROVE' ? 'ACTIVE' : 'INACTIVE'),
    };
    this.trackingGateway.emitToDriver(driverId, 'driver.status.updated', payload);
    this.trackingGateway.emitToAdmin('driver.status.updated', payload);

    return {
      success: true,
      driver: {
        id: driver.id,
        status: driver.status,
        isOnline: driver.isOnline,
        vehicleStatus: payload.vehicleStatus,
      },
    };
  }

  async manualAssign(bookingId: string, driverId: string) {
    if (!bookingId?.trim() || !driverId?.trim()) {
      throw new BadRequestException('Booking ID and Driver ID are required.');
    }

    if (this.prisma?.isConnected) {
      const booking = await this.prisma.booking.findFirst({
        where: { OR: [{ id: bookingId }, { bookingNumber: bookingId }] },
      });
      if (!booking) throw new NotFoundException('Booking not found.');

      const driver = await this.prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: { user: true, vehicles: { where: { status: 'ACTIVE' } } },
      });
      if (!driver) throw new NotFoundException('Driver not found.');
      if (driver.status !== 'APPROVED') {
        throw new BadRequestException('Driver must be approved before manual assignment.');
      }

      const vehicle =
        driver.vehicles.find((v) => v.type === booking.vehicleType) ||
        driver.vehicles[0];
      if (!vehicle) {
        throw new BadRequestException('Driver does not have an active vehicle.');
      }

      const result = await this.prisma.$transaction(async (tx) => {
        const won = await tx.booking.updateMany({
          where: { id: booking.id, status: 'SEARCHING_DRIVER' },
          data: { status: 'ASSIGNED' },
        });
        if (won.count !== 1) {
          throw new ConflictException('Booking is no longer waiting for dispatch.');
        }
        await tx.assignment.updateMany({
          where: { bookingId: booking.id, status: 'OFFERED' },
          data: { status: 'CANCELLED' },
        });
        const previous = await tx.assignment.aggregate({
          where: { bookingId: booking.id },
          _max: { attemptNumber: true },
        });
        const now = new Date();
        await tx.assignment.create({
          data: {
            bookingId: booking.id,
            driverId: driver.id,
            vehicleId: vehicle.id,
            status: 'ACCEPTED',
            attemptNumber: (previous._max.attemptNumber || 0) + 1,
            offeredAt: now,
            expiresAt: now,
            acceptedAt: now,
          },
        });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            fromStatus: 'SEARCHING_DRIVER',
            toStatus: 'ASSIGNED',
            note: 'Manual dispatch assignment by Operations Admin',
          },
        });
        return tx.booking.findUniqueOrThrow({ where: { id: booking.id } });
      });

      const driverDetails = {
        id: driver.id,
        name: driver.user?.name || 'Assigned Driver',
        phone: driver.user?.phone || '',
        vehicle: {
          registrationNumber: vehicle.registrationNumber,
          model: vehicle.registrationNumber,
          type: vehicle.type,
        },
        currentLat: driver.currentLat ? Number(driver.currentLat) : undefined,
        currentLng: driver.currentLng ? Number(driver.currentLng) : undefined,
      };
      const driverBooking = {
        id: result.bookingNumber,
        bookingNumber: result.bookingNumber,
        status: result.status,
        vehicleType: result.vehicleType,
        pickupAddress: result.pickupAddress,
        dropAddress: result.dropAddress,
        pickupLat: Number(result.pickupLat),
        pickupLng: Number(result.pickupLng),
        dropLat: Number(result.dropLat),
        dropLng: Number(result.dropLng),
        distanceKm: Number(result.distanceMeters) / 1000,
        durationMin: Math.round(result.durationSeconds / 60),
        totalAmount: Number(result.totalAmount),
        fare: Number(result.totalAmount),
        paymentMode: result.paymentMode,
        goodsDescription: result.goodsDescription,
        pickupOtp: result.pickupOtp,
        deliveryOtp: result.deliveryOtp,
        createdAt: result.createdAt.toISOString(),
      };

      this.trackingGateway.emitToBooking(result.bookingNumber, 'driver.assigned', {
        bookingId: result.bookingNumber,
        status: 'ASSIGNED',
        driver: driverDetails,
      });
      this.trackingGateway.emitToDriver(driver.id, 'job.assigned', {
        driverId: driver.id,
        bookingId: result.bookingNumber,
        booking: driverBooking,
      });

      return { success: true, booking: driverBooking };
    }

    return this.dispatchService.manualAssignDriver(bookingId, driverId);
  }

  async getSettlements() {
    if (this.prisma?.isConnected) {
      const entries = await this.prisma.partnerLedgerEntry.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      let totalCredits = 0;
      let totalDebits = 0;
      for (const e of entries) {
        if (e.direction === 'CREDIT') totalCredits += Number(e.amount);
        if (e.direction === 'DEBIT') totalDebits += Number(e.amount);
      }
      return {
        totalCredits: parseFloat(totalCredits.toFixed(2)),
        totalDebits: parseFloat(totalDebits.toFixed(2)),
        netPayableBalance: parseFloat((totalCredits - totalDebits).toFixed(2)),
        entries: entries.map((e) => ({
          id: e.id,
          partnerId: e.partnerId,
          bookingId: e.bookingId,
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
}

