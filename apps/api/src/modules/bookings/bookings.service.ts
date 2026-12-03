import {
  Injectable,
  NotFoundException,
  BadRequestException,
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
  createDispatchBooking(dto: {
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
    const bookingId = dto.bookingRefId || `PTX-${Math.floor(100000 + Math.random() * 900000)}`;

    const newBooking = {
      id: bookingId,
      bookingNumber: bookingId,
      customerName: dto.customerName || 'Portex Customer',
      customerPhone: dto.customerPhone || '',
      customerEmail: dto.customerEmail || '',
      pickup: dto.pickupAddress,
      pickupAddress: dto.pickupAddress,
      drop: dto.dropAddress,
      dropAddress: dto.dropAddress,
      vehicleName: dto.vehicleName || 'Tata Ace',
      vehicleType: dto.vehicleType || 'TATA_ACE',
      fare: dto.fare || 0,
      totalAmount: dto.fare || 0,
      paymentMode: dto.paymentMode || 'COD',
      cargoDesc: dto.cargoDesc || 'General Cargo',
      distanceKm: dto.distanceKm || 0,
      durationMin: dto.durationMin || 0,
      pickupWindow: dto.pickupWindow || 'As soon as possible',
      pickupLat: dto.pickupLat ?? null,
      pickupLng: dto.pickupLng ?? null,
      dropLat: dto.dropLat ?? null,
      dropLng: dto.dropLng ?? null,
      isApproximate: dto.isApproximate ?? false,
      dispatchedAt:
        dto.dispatchedAt ||
        new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      status: BookingStatus.SEARCHING_DRIVER,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.store.bookings.set(bookingId, newBooking);
    this.store.saveBookingsToDisk();

    this.logger.log(`[Dispatch Database] Saved order #${bookingId} for ${newBooking.customerEmail}`);
    return { success: true, booking: newBooking };
  }

  getDispatchBookings(email?: string, phone?: string) {
    let list = Array.from(this.store.bookings.values());
    if (email) {
      const cleanEmail = email.trim().toLowerCase();
      list = list.filter((b) => (b.customerEmail || '').toLowerCase() === cleanEmail);
    } else if (phone) {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      if (!cleanPhone) return [];
      list = list.filter((b) => (b.customerPhone || '').includes(cleanPhone));
    } else {
      return [];
    }
    return list.sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
    );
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

  cancelBooking(id: string, reason?: string, actorId?: string) {
    return this.updateBookingStatus(
      id,
      BookingStatus.CANCELLED,
      actorId,
      undefined,
      reason || 'Customer cancellation',
    );
  }
}

