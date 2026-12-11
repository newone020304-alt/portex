import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  DataStore,
  BookingStatus,
  PaymentMode,
  VehicleType,
} from '../../database/data-store';
import { PricingService } from '../pricing/pricing.service';
import { DispatchService } from '../dispatch/dispatch.service';
import { TrackingGateway } from '../tracking/tracking.gateway';
import { SettlementsService } from '../settlements/settlements.service';
import { PrismaService } from '../../database/prisma.service';

export interface CreateBookingDto {
  quoteId: string;
  goodsDescription?: string;
  goodsWeightKg?: number;
  paymentMode?: PaymentMode;
  scheduledFor?: string;
}

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);
  private store = DataStore.getInstance();

  constructor(
    private readonly pricingService: PricingService,
    private readonly dispatchService: DispatchService,
    private readonly trackingGateway: TrackingGateway,
    private readonly settlementsService: SettlementsService,
    private readonly prisma: PrismaService = null as any,
  ) {}

  /**
   * Creates a booking from a valid, unexpired Quote
   */
  async createBooking(dto: CreateBookingDto, customerId?: string) {
    const quote = this.pricingService.getQuoteById(dto.quoteId);
    if (!quote) {
      throw new NotFoundException('Quote not found or expired');
    }

    if (new Date() > new Date(quote.expiresAt)) {
      throw new BadRequestException('Fare quote has expired. Please recalculate.');
    }

    const bookingId = uuidv4();
    const bookingNumber = `PTX-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000,
    )}`;

    // OTP for secure pickup and delivery handovers
    const pickupOtp = Math.floor(1000 + Math.random() * 9000).toString();
    const deliveryOtp = Math.floor(1000 + Math.random() * 9000).toString();

    const paymentMode = dto.paymentMode || PaymentMode.COD;
    // COD automatically transitions to CONFIRMED and triggers SEARCHING_DRIVER
    const initialStatus = BookingStatus.SEARCHING_DRIVER;

    const booking = {
      id: bookingId,
      bookingNumber,
      customerId:
        customerId ||
        quote.customerId ||
        this.store.users.find((u) => u.role === 'CUSTOMER')?.id,
      cityId: quote.cityId,
      quoteId: quote.id,
      status: initialStatus,
      paymentMode,
      pickupAddress: quote.pickupAddress,
      pickupLat: quote.pickupLat,
      pickupLng: quote.pickupLng,
      dropAddress: quote.dropAddress,
      dropLat: quote.dropLat,
      dropLng: quote.dropLng,
      vehicleType: quote.vehicleType,
      goodsDescription: dto.goodsDescription || 'Standard Cargo',
      goodsWeightKg: dto.goodsWeightKg || 50,
      scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
      distanceMeters: quote.distanceMeters,
      distanceKm: quote.distanceKm,
      durationSeconds: quote.durationSeconds,
      durationMinutes: quote.durationMinutes,
      fareSnapshot: quote.fareBreakdown,
      totalAmount: quote.totalAmount,
      currency: 'INR',
      pickupOtp,
      deliveryOtp,
      trackingToken: uuidv4().replace(/-/g, ''),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.store.bookings.set(bookingId, booking);
    this.store.saveBookingsToDisk();

    // Initial audit entry
    this.store.bookingStatusHistory.push({
      id: uuidv4(),
      bookingId,
      fromStatus: null,
      toStatus: initialStatus,
      note: 'Booking placed and validated against server fare snapshot.',
      createdAt: new Date(),
    });

    this.logger.log(
      `Booking #${bookingNumber} created. Searching for nearby ${booking.vehicleType} drivers.`,
    );

    // Broadcast creation
    this.trackingGateway.emitToAdmin('booking.created', { booking });

    // Trigger dispatch engine asynchronously
    setTimeout(() => {
      this.dispatchService.dispatchBooking(bookingId);
    }, 500);

    return booking;
  }

  /**
   * Retrieves single booking with live details
   */
  getBookingById(id: string) {
    const booking = this.store.bookings.get(id);
    if (!booking) {
      throw new NotFoundException(`Booking ${id} not found`);
    }

    const history = this.store.bookingStatusHistory.filter(
      (h) => h.bookingId === id,
    );

    return {
      ...booking,
      history,
    };
  }

  /**
   * Persists customer direct WhatsApp / Web app freight dispatch request
   */
  async createDispatchBooking(dto: {
    bookingRefId: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    pickupAddress: string;
    dropAddress: string;
    vehicleName: string;
    vehicleType?: string;
    fare: number;
    paymentMode?: string;
    cargoDesc?: string;
    distanceKm?: number;
    durationMin?: number;
    pickupWindow?: string;
    pickupLat?: number;
    pickupLng?: number;
    dropLat?: number;
    dropLng?: number;
    isApproximate?: boolean;
    dispatchedAt?: string;
  }) {
    if (!this.prisma?.isConnected) {
      throw new ServiceUnavailableException('Booking requests require the PostgreSQL database. Please try again when the connection is restored.');
    }
    if (!dto.bookingRefId?.trim()) throw new BadRequestException('A booking reference is required.');
    if (!dto.customerName?.trim() || !dto.customerPhone?.trim()) throw new BadRequestException('Customer name and phone are required.');
    if (!dto.pickupAddress?.trim() || !dto.dropAddress?.trim()) throw new BadRequestException('Pickup and delivery addresses are required.');
    if (![dto.pickupLat, dto.pickupLng, dto.dropLat, dto.dropLng].every(Number.isFinite) ||
        Number(dto.pickupLat) < -90 || Number(dto.pickupLat) > 90 || Number(dto.dropLat) < -90 || Number(dto.dropLat) > 90 ||
        Number(dto.pickupLng) < -180 || Number(dto.pickupLng) > 180 || Number(dto.dropLng) < -180 || Number(dto.dropLng) > 180) {
      throw new BadRequestException('Valid pickup and delivery map coordinates are required.');
    }
    const supportedVehicleTypes = new Set(['TWO_WHEELER', 'THREE_WHEELER', 'THREE_WHEELER_ELECTRIC', 'TATA_ACE', 'PICKUP_8FT', 'TATA_407']);
    const vehicleType = String(dto.vehicleType || '').toUpperCase();
    if (!supportedVehicleTypes.has(vehicleType)) {
      throw new BadRequestException('This vehicle type is not available for driver dispatch yet. Choose a goods vehicle from the list.');
    }
    const fare = Number(dto.fare);
    const distanceKm = Number(dto.distanceKm);
    const durationMin = Number(dto.durationMin);
    if (![fare, distanceKm, durationMin].every(Number.isFinite) || fare < 0 || distanceKm < 0 || durationMin < 0) {
      throw new BadRequestException('Fare and route values must be valid non-negative numbers.');
    }
    const pickupWindow = dto.pickupWindow?.trim();
    const scheduleMatch = pickupWindow?.match(/^(\d{4}-\d{2}-\d{2})\s+at\s+(\d{2}:\d{2})$/);
    const pickupDate = scheduleMatch
      ? new Date(`${scheduleMatch[1]}T${scheduleMatch[2]}:00+05:30`)
      : pickupWindow && !/^as soon as possible$/i.test(pickupWindow)
        ? new Date(pickupWindow)
        : null;
    if (pickupDate && (!Number.isFinite(pickupDate.getTime()) || pickupDate.getTime() <= Date.now())) {
      throw new BadRequestException('Scheduled pickup must be a valid future date and time.');
    }
    const bookingId = dto.bookingRefId.trim();
    const phone = dto.customerPhone.trim();
    const email = dto.customerEmail?.trim().toLowerCase() || null;
    const { booking, user } = await this.prisma.$transaction(async (tx) => {
      const existingByPhone = await tx.user.findUnique({ where: { phone }, select: { id: true } });
      const existingByEmail = email
        ? await tx.user.findUnique({ where: { email }, select: { id: true } })
        : null;
      if (existingByPhone && existingByEmail && existingByPhone.id !== existingByEmail.id) {
        throw new ConflictException('That email address and phone number belong to different accounts.');
      }
      const existing = existingByEmail || existingByPhone;
      const user = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: { phone, email: email || undefined, name: dto.customerName.trim() },
          })
        : await tx.user.create({
            data: { phone, name: dto.customerName.trim(), email, role: 'CUSTOMER' },
          });
      const city = await tx.city.upsert({
        where: { code: 'DEL' },
        create: { code: 'DEL', name: 'Delhi NCR', state: 'Delhi' },
        update: {},
      });
      const booking = await tx.booking.create({
        data: {
          bookingNumber: bookingId,
          customerId: user.id,
          cityId: city.id,
          status: 'SEARCHING_DRIVER',
          paymentMode: String(dto.paymentMode || 'COD').toUpperCase() === 'ONLINE' ? 'ONLINE' : 'COD',
          pickupAddress: dto.pickupAddress.trim(),
          pickupLat: Number(dto.pickupLat),
          pickupLng: Number(dto.pickupLng),
          dropAddress: dto.dropAddress.trim(),
          dropLat: Number(dto.dropLat),
          dropLng: Number(dto.dropLng),
          vehicleType: vehicleType as any,
          goodsDescription: dto.cargoDesc?.trim() || 'General Cargo',
          scheduledFor: pickupDate,
          distanceMeters: Math.round(distanceKm * 1000),
          durationSeconds: Math.round(durationMin * 60),
          fareSnapshot: { fare, approximate: Boolean(dto.isApproximate) },
          totalAmount: fare,
        },
      });
      await tx.bookingStatusHistory.create({
        data: { bookingId: booking.id, toStatus: 'SEARCHING_DRIVER', note: 'Customer dispatch request created.' },
      });
      return { booking, user };
    });
    try {
      await this.dispatchService.dispatchDatabaseBooking(booking.id);
    } catch (error) {
      this.logger.error(`Booking ${bookingId} was saved, but dispatch could not start.`, error instanceof Error ? error.stack : undefined);
    }
    const result = {
      ...booking,
      id: booking.bookingNumber,
      pickup: booking.pickupAddress,
      drop: booking.dropAddress,
      fare: Number(booking.totalAmount),
      totalAmount: Number(booking.totalAmount),
      distanceKm: booking.distanceMeters / 1000,
      durationMin: Math.round(booking.durationSeconds / 60),
      customerName: user.name,
      customerPhone: user.phone,
      customerEmail: user.email,
    };
    this.trackingGateway.emitToAdmin('booking.created', { booking: result });
    return { success: true, booking: result };
  }

  async getDispatchBookings(email?: string, phone?: string) {
    if (!this.prisma?.isConnected) {
      throw new ServiceUnavailableException('Order history requires the PostgreSQL database. Please try again when the connection is restored.');
    }
    const cleanEmail = email?.trim().toLowerCase();
    const cleanPhone = phone?.replace(/\D/g, '').slice(-10);
    if (!cleanEmail && !cleanPhone) return [];
    const bookings = await this.prisma.booking.findMany({
      where: cleanEmail
        ? { customer: { email: cleanEmail } }
        : { customer: { phone: { contains: cleanPhone } } },
      include: {
        customer: true,
        assignments: {
          where: { status: { in: ['ACCEPTED', 'COMPLETED'] } },
          include: { driver: { include: { user: true, vehicles: true } } },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return bookings.map((booking) => {
      const accepted = booking.assignments[0];
      return {
        ...booking,
        id: booking.bookingNumber,
        pickup: booking.pickupAddress,
        drop: booking.dropAddress,
        fare: Number(booking.totalAmount),
        totalAmount: Number(booking.totalAmount),
        distanceKm: booking.distanceMeters / 1000,
        durationMin: Math.round(booking.durationSeconds / 60),
        customerName: booking.customer.name,
        customerPhone: booking.customer.phone,
        customerEmail: booking.customer.email,
        driverDetails: accepted ? {
          id: accepted.driver.id,
          name: accepted.driver.user.name,
          phone: accepted.driver.user.phone,
          vehicle: accepted.driver.vehicles[0],
        } : null,
      };
    });
  }

  /**
   * Retrieves all bookings for Customer or Admin
   */
  getAllBookings(customerId?: string) {
    let list = Array.from(this.store.bookings.values());
    if (customerId) {
      list = list.filter((b) => b.customerId === customerId);
    }
    return list.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  /**
   * Strict State Transition Policy from Section 8 of Blueprint
   */
  updateBookingStatus(
    bookingId: string,
    targetStatus: BookingStatus,
    actorId?: string,
    otp?: string,
    reason?: string,
  ) {
    const booking = this.store.bookings.get(bookingId);
    if (!booking) {
      throw new NotFoundException(`Booking ${bookingId} not found`);
    }

    const current = booking.status;

    // Validate Transition Matrix
    const validTransitions: Record<BookingStatus, BookingStatus[]> = {
      [BookingStatus.PENDING_PAYMENT]: [
        BookingStatus.CONFIRMED,
        BookingStatus.PAYMENT_FAILED,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.CONFIRMED]: [
        BookingStatus.SEARCHING_DRIVER,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.SEARCHING_DRIVER]: [
        BookingStatus.ASSIGNED,
        BookingStatus.NO_DRIVER_FOUND,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.ASSIGNED]: [
        BookingStatus.DRIVER_ARRIVING,
        BookingStatus.SEARCHING_DRIVER,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.DRIVER_ARRIVING]: [
        BookingStatus.PICKED_UP,
        BookingStatus.SEARCHING_DRIVER,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.PICKED_UP]: [BookingStatus.IN_TRANSIT],
      [BookingStatus.IN_TRANSIT]: [BookingStatus.DELIVERED],
      [BookingStatus.DELIVERED]: [BookingStatus.COMPLETED],
      [BookingStatus.COMPLETED]: [],
      [BookingStatus.CANCELLED]: [],
      [BookingStatus.NO_DRIVER_FOUND]: [BookingStatus.SEARCHING_DRIVER],
      [BookingStatus.PAYMENT_FAILED]: [BookingStatus.PENDING_PAYMENT],
    };

    const allowed = validTransitions[current] || [];
    if (!allowed.includes(targetStatus)) {
      throw new BadRequestException(
        `Invalid status transition from ${current} to ${targetStatus}`,
      );
    }

    // OTP Verification checks
    if (targetStatus === BookingStatus.PICKED_UP && otp) {
      if (booking.pickupOtp && otp !== booking.pickupOtp) {
        throw new BadRequestException('Invalid Pickup OTP');
      }
    }

    if (targetStatus === BookingStatus.DELIVERED && otp) {
      if (booking.deliveryOtp && otp !== booking.deliveryOtp) {
        throw new BadRequestException('Invalid Delivery OTP');
      }
    }

    booking.status = targetStatus;
    booking.updatedAt = new Date();

    // Record audit trail
    this.store.bookingStatusHistory.push({
      id: uuidv4(),
      bookingId,
      fromStatus: current,
      toStatus: targetStatus,
      actorUserId: actorId,
      note: reason || `Transitioned to ${targetStatus}`,
      createdAt: new Date(),
    });

    // If trip completed, process settlement and invoice
    if (targetStatus === BookingStatus.COMPLETED) {
      this.settlementsService.processBookingCompletion(booking);
    }

    // Broadcast update via WebSockets to Customer & Admin
    this.trackingGateway.emitToBooking(bookingId, 'booking.status.updated', {
      bookingId,
      status: targetStatus,
      reason,
      invoice: booking.invoice,
    });

    return booking;
  }

  async cancelBooking(id: string, reason?: string, actorId?: string) {
    if (this.prisma?.isConnected) {
      const booking = await this.prisma.booking.findFirst({
        where: { OR: [{ id }, { bookingNumber: id }] },
        include: { assignments: { where: { status: 'OFFERED' } } },
      });
      if (!booking) throw new NotFoundException(`Booking ${id} not found`);
      if (!['SEARCHING_DRIVER', 'ASSIGNED', 'DRIVER_ARRIVING'].includes(booking.status)) {
        throw new BadRequestException(`A booking cannot be cancelled after it reaches ${booking.status}.`);
      }
      const result = await this.prisma.$transaction(async (tx) => {
        const changed = await tx.booking.updateMany({
          where: { id: booking.id, status: booking.status },
          data: { status: 'CANCELLED' },
        });
        if (changed.count !== 1) throw new ConflictException('The booking changed while cancellation was being processed. Refresh and try again.');
        await tx.assignment.updateMany({
          where: { bookingId: booking.id, status: 'OFFERED' },
          data: { status: 'CANCELLED' },
        });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            fromStatus: booking.status,
            toStatus: 'CANCELLED',
            actorUserId: actorId,
            note: reason || 'Customer cancellation',
          },
        });
        return tx.booking.findUniqueOrThrow({ where: { id: booking.id } });
      });
      booking.assignments.forEach((assignment) => {
        this.trackingGateway.emitToDriver(assignment.driverId, 'driver.offer.expired', { assignmentId: assignment.id });
      });
      this.trackingGateway.emitToBooking(booking.bookingNumber, 'booking.status.updated', {
        bookingId: booking.bookingNumber,
        status: 'CANCELLED',
        reason: reason || 'Customer cancellation',
      });
      return { ...result, id: result.bookingNumber, pickup: result.pickupAddress, drop: result.dropAddress, fare: Number(result.totalAmount) };
    }
    if (process.env.REQUIRE_DATABASE === 'true') {
      throw new ServiceUnavailableException('Booking cancellation requires the PostgreSQL database. Please try again when the connection is restored.');
    }
    return this.updateBookingStatus(
      id,
      BookingStatus.CANCELLED,
      actorId,
      undefined,
      reason || 'Customer cancellation',
    );
  }
}

