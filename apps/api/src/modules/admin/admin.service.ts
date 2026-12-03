import { Injectable } from '@nestjs/common';
import { DataStore, BookingStatus } from '../../database/data-store';
import { DispatchService } from '../dispatch/dispatch.service';
import { SettlementsService } from '../settlements/settlements.service';

@Injectable()
export class AdminService {
  private store = DataStore.getInstance();

  constructor(
    private readonly dispatchService: DispatchService,
    private readonly settlementsService: SettlementsService,
  ) {}

  getDashboardMetrics() {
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
    const totalDrivers = this.store.driverProfiles.length;
    const totalVehicles = this.store.vehicles.length;

    return {
      overview: {
        totalBookings,
        activeTripsCount: activeTrips.length,
        completedTripsCount: completedTrips.length,
        totalRevenue: parseFloat(totalRevenue.toFixed(2)),
        platformCommission: parseFloat(platformCommission.toFixed(2)),
        onlineDriversCount: onlineDrivers.length,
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
          name: u?.name,
          phone: u?.phone,
          isOnline: d.isOnline,
          status: d.status,
          vehicle: v ? `${v.type} (${v.registrationNumber})` : 'Unassigned',
        };
      }),
    };
  }

  manualAssign(bookingId: string, driverId: string) {
    return this.dispatchService.manualAssignDriver(bookingId, driverId);
  }

  getSettlements() {
    return this.settlementsService.getPartnerSummary();
  }
}

