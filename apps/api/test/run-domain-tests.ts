import * as assert from 'assert';
import { DataStore, BookingStatus, VehicleType, AssignmentStatus, PaymentMode } from '../src/database/data-store';
import { LocationsService } from '../src/modules/locations/locations.service';
import { PricingService } from '../src/modules/pricing/pricing.service';
import { DispatchService } from '../src/modules/dispatch/dispatch.service';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import { SettlementsService } from '../src/modules/settlements/settlements.service';
import { TrackingGateway } from '../src/modules/tracking/tracking.gateway';
import { AdminService } from '../src/modules/admin/admin.service';
import { AdminKeyGuard } from '../src/modules/admin/admin-key.guard';
import { DriversService } from '../src/modules/drivers/drivers.service';
import { AuthService } from '../src/modules/auth/auth.service';

async function runTestSuite() {
  console.log('🧪 Starting PORTEX Delhi NCR Core Domain Test Suite...\n');

  const store = DataStore.getInstance();
  const locationsService = new LocationsService();
  const pricingService = new PricingService(locationsService);
  const trackingGateway = new TrackingGateway();
  const dispatchService = new DispatchService(trackingGateway, locationsService);
  const settlementsService = new SettlementsService();
  const bookingsService = new BookingsService(
    pricingService,
    dispatchService,
    trackingGateway,
    settlementsService,
  );

  // -------------------------------------------------------------
  // Test 1: Pricing Engine Verification for All 6 Vehicle Classes in Delhi
  // -------------------------------------------------------------
  console.log('▶ Test 1: Verifying User-Specified Fare Rules for 6 Delhi Vehicle Classes');
  
  // 1. Two-Wheeler (up to 20kg): Base starts at ₹60, min ~₹48
  const twRule = store.pricingRules.find((r) => r.vehicleType === VehicleType.TWO_WHEELER);
  assert(twRule && twRule.baseFare === 60 && twRule.minFare === 48, '2W rule matches specs');
  const twBreakdown = pricingService.calculateFare(2, twRule);
  console.log('  ✔ Two-Wheeler: Base ₹60, Min ₹48, Total for 2km: ₹' + twBreakdown.total);

  // 2. Three-Wheeler (500kg): Base starts around ₹170
  const thwRule = store.pricingRules.find((r) => r.vehicleType === VehicleType.THREE_WHEELER);
  assert(thwRule && thwRule.baseFare === 170, '3W rule matches specs');
  console.log('  ✔ Three-Wheeler (500kg): Base ₹170, Total: ₹' + pricingService.calculateFare(2.5, thwRule).total);

  // 3. Three-Wheeler Electric (750kg): Base starts around ₹350
  const thwEvRule = store.pricingRules.find((r) => r.vehicleType === VehicleType.THREE_WHEELER_ELECTRIC);
  assert(thwEvRule && thwEvRule.baseFare === 350, '3W Electric rule matches specs');
  console.log('  ✔ Three-Wheeler Electric (750kg): Base ₹350, Total: ₹' + pricingService.calculateFare(3, thwEvRule).total);

  // 4. Tata Ace / Mini Truck (750kg): Base starts around ₹260
  const aceRule = store.pricingRules.find((r) => r.vehicleType === VehicleType.TATA_ACE);
  assert(aceRule && aceRule.baseFare === 260, 'Tata Ace rule matches specs');
  console.log('  ✔ Tata Ace (750kg): Base ₹260, Total: ₹' + pricingService.calculateFare(3, aceRule).total);

  // 5. Pickup 8ft (1250kg): Base starts around ₹310
  const pickupRule = store.pricingRules.find((r) => r.vehicleType === VehicleType.PICKUP_8FT);
  assert(pickupRule && pickupRule.baseFare === 310, 'Pickup 8ft rule matches specs');
  console.log('  ✔ Pickup 8ft (1250kg): Base ₹310, Total: ₹' + pricingService.calculateFare(3, pickupRule).total);

  // 6. Tata 407 (2500kg): Base starts around ₹590
  const t407Rule = store.pricingRules.find((r) => r.vehicleType === VehicleType.TATA_407);
  assert(t407Rule && t407Rule.baseFare === 590, 'Tata 407 rule matches specs');
  console.log('  ✔ Tata 407 (2500kg): Base ₹590, Total: ₹' + pricingService.calculateFare(4, t407Rule).total);

  // -------------------------------------------------------------
  // Test 2: Delhi Multi-Vehicle Quote Generation
  // -------------------------------------------------------------
  console.log('\n▶ Test 2: Delhi Route Quote Generation (CP to Nehru Place)');
  const quotesRes = pricingService.generateQuotes({
    pickupAddress: 'Connaught Place, New Delhi',
    dropAddress: 'Nehru Place IT Hub, New Delhi',
    pickupLat: 28.6315,
    pickupLng: 77.2167,
    dropLat: 28.5494,
    dropLng: 77.2533,
  });

  assert.strictEqual(quotesRes.quotes.length, 6, 'Should generate quotes for all 6 vehicle categories');
  console.log(`  ✔ Successfully generated 6 vehicle quotes across Delhi route (~${quotesRes.quotes[0].distanceKm} km)`);

  // -------------------------------------------------------------
  // Test 3: Booking State Machine in Delhi
  // -------------------------------------------------------------
  console.log('\n▶ Test 3: Delhi Booking Creation & Status Stepper');
  const aceQuote = quotesRes.quotes.find((q: any) => q.vehicleType === VehicleType.TATA_ACE);
  const booking = await bookingsService.createBooking({
    quoteId: aceQuote.quoteId,
    goodsDescription: 'Electronics & Commercial Boxes',
    goodsWeightKg: 450,
    paymentMode: PaymentMode.COD,
  });

  assert(booking.id, 'Booking created');
  assert.strictEqual(booking.status, BookingStatus.SEARCHING_DRIVER);
  console.log(`  ✔ Created Delhi Booking #${booking.bookingNumber} for ${booking.vehicleType}`);

  // Test Driver Offer & Atomic Acceptance
  const assignmentId = 'delhi-assign-' + Date.now();
  const delhiDriver = store.driverProfiles[0]; // Ramesh Kumar (Tata Ace, DL-01-AB-1234)
  store.assignments.set(assignmentId, {
    id: assignmentId,
    bookingId: booking.id,
    driverId: delhiDriver.id,
    vehicleId: store.vehicles[0].id,
    status: AssignmentStatus.OFFERED,
    attemptNumber: 1,
    offeredAt: new Date(),
    expiresAt: new Date(Date.now() + 20000),
  });

  const acceptRes = await dispatchService.acceptOffer(assignmentId, delhiDriver.id);
  assert.strictEqual(acceptRes.success, true);
  assert.strictEqual(booking.status, BookingStatus.ASSIGNED);
  console.log(`  ✔ Driver ${delhiDriver.id} accepted booking atomically`);

  // Progress trip
  bookingsService.updateBookingStatus(booking.id, BookingStatus.DRIVER_ARRIVING);
  bookingsService.updateBookingStatus(booking.id, BookingStatus.PICKED_UP, undefined, booking.pickupOtp);
  bookingsService.updateBookingStatus(booking.id, BookingStatus.IN_TRANSIT);
  bookingsService.updateBookingStatus(booking.id, BookingStatus.DELIVERED, undefined, booking.deliveryOtp);
  bookingsService.updateBookingStatus(booking.id, BookingStatus.COMPLETED);

  const completedBooking = booking as any;
  assert(completedBooking.invoice, 'GST Invoice created');
  console.log(`  ✔ Trip completed. GST Invoice: #${completedBooking.invoice.invoiceNumber}`);

  // -------------------------------------------------------------
  // Test 4: Admin Approval, Vehicle Activation & Recent GPS Guard
  // -------------------------------------------------------------
  console.log('\n▶ Test 4: Verifying Admin DB-Backed Approval & Driver Availability Guards');
  const pendingDriverId = 'pending-drv-1';
  const pendingPartnerId = 'pending-partner-1';
  let driverUpdateArgs: any = null;
  let vehicleUpdateArgs: any = null;
  let partnerUpdateArgs: any = null;
  let dispatchQueryArgs: any = null;

  const mockPrisma: any = {
    isConnected: true,
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(mockPrisma),
    driverProfile: {
      findUnique: async (args: any) => {
        if (args?.where?.id === pendingDriverId) {
          return {
            id: pendingDriverId,
            userId: 'usr-1',
            partnerId: pendingPartnerId,
            status: 'PENDING',
            isOnline: false,
            user: { name: 'Test Driver', phone: '+919999999999', email: 'test@portex.in' },
            partner: { id: pendingPartnerId, displayName: 'Test Fleet', status: 'PENDING' },
            vehicles: [{ id: 'veh-1', currentDriverId: pendingDriverId, registrationNumber: 'DL01AB0001', type: 'TATA_ACE', status: 'PENDING' }],
          };
        }
        return null;
      },
      update: async (args: any) => {
        driverUpdateArgs = args;
        return {
          id: args.where.id,
          status: args.data.status,
          isOnline: args.data.isOnline ?? false,
          user: { name: 'Test Driver' },
        };
      },
      findMany: async (args: any) => {
        dispatchQueryArgs = args;
        return [];
      },
    },
    fleetPartner: {
      update: async (args: any) => {
        partnerUpdateArgs = args;
        return { id: args.where.id, status: args.data.status };
      },
    },
    vehicle: {
      updateMany: async (args: any) => {
        vehicleUpdateArgs = args;
        return { count: 1 };
      },
      findMany: async () => [{ id: 'veh-1', status: 'ACTIVE' }],
    },
    booking: {
      findUnique: async () => ({
        id: 'bk-db-1',
        bookingNumber: 'PTX-DB-1',
        status: 'SEARCHING_DRIVER',
        vehicleType: VehicleType.TATA_ACE,
        pickupLat: 28.63,
        pickupLng: 77.21,
        scheduledFor: null,
      }),
    },
    assignment: {
      findFirst: async () => null,
      findMany: async () => [],
    },
  };

  const adminService = new AdminService(dispatchService, settlementsService, mockPrisma, trackingGateway);
  const approvedRes = await adminService.reviewDriver(pendingDriverId, 'APPROVE');
  assert.strictEqual(approvedRes.success, true);
  assert.strictEqual(driverUpdateArgs.data.status, 'APPROVED');
  assert.strictEqual(partnerUpdateArgs.data.status, 'APPROVED');
  assert.strictEqual(vehicleUpdateArgs.data.status, 'ACTIVE');
  console.log('  ✔ Admin approval activates driver, fleet partner, and linked vehicle in DB transaction');

  const authService = new AuthService(mockPrisma);
  const driversService = new DriversService(
    dispatchService,
    bookingsService,
    trackingGateway,
    settlementsService,
    mockPrisma,
    authService,
  );

  let rejectedGoingOnline = false;
  try {
    await driversService.setAvailability(pendingDriverId, true, 28.63, 77.21);
  } catch (err: any) {
    rejectedGoingOnline = err?.status === 403;
  }
  assert.strictEqual(rejectedGoingOnline, true, 'Pending driver must be blocked from going online');
  console.log('  ✔ Pending driver is blocked from going online');

  const dbDispatchService = new DispatchService(trackingGateway, locationsService, mockPrisma);
  await dbDispatchService.dispatchDatabaseBooking('bk-db-1');
  assert.strictEqual(dispatchQueryArgs?.where?.status, 'APPROVED');
  assert.strictEqual(dispatchQueryArgs?.where?.isOnline, true);
  assert(dispatchQueryArgs?.where?.lastLocationAt?.gte instanceof Date, 'Dispatch checks recent GPS location');
  assert.strictEqual(dispatchQueryArgs?.where?.vehicles?.some?.status, 'ACTIVE');
  console.log('  ✔ Dispatch query requires APPROVED status, online flag, ACTIVE matching vehicle, and recent GPS');

  const guard = new AdminKeyGuard();
  const prevAdminKey = process.env.ADMIN_API_KEY;
  process.env.ADMIN_API_KEY = 'secret-ops-key';
  const makeCtx = (headers: Record<string, string>) =>
    ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as any;
  assert.strictEqual(guard.canActivate(makeCtx({ 'x-admin-key': 'secret-ops-key' })), true);
  let unauthorizedThrown = false;
  try {
    guard.canActivate(makeCtx({ 'x-admin-key': 'wrong' }));
  } catch {
    unauthorizedThrown = true;
  }
  assert.strictEqual(unauthorizedThrown, true);
  if (prevAdminKey === undefined) delete process.env.ADMIN_API_KEY;
  else process.env.ADMIN_API_KEY = prevAdminKey;
  console.log('  ✔ AdminKeyGuard verifies operator key when configured');

  console.log('\n======================================================');
  console.log('🎉 ALL DELHI NCR PLATFORM TESTS PASSED WITH 100% SUCCESS!');
  console.log('======================================================\n');
}

runTestSuite().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
