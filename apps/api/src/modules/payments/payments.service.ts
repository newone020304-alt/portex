import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DataStore, PaymentMode } from '../../database/data-store';

export interface CreatePaymentOrderDto {
  bookingId: string;
  amount: number;
  mode: PaymentMode;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private store = DataStore.getInstance();

  /**
   * Creates a payment record / mock online order
   * Designed so Razorpay Orders API can be swapped in seamlessly in future.
   */
  createPaymentOrder(dto: CreatePaymentOrderDto) {
    const paymentId = uuidv4();
    const mockOrderId = `order_${uuidv4().substring(0, 14)}`;

    const payment = {
      id: paymentId,
      bookingId: dto.bookingId,
      provider: dto.mode === PaymentMode.COD ? 'COD' : 'MOCK_GATEWAY',
      providerOrderId: mockOrderId,
      amount: dto.amount,
      mode: dto.mode,
      status: dto.mode === PaymentMode.COD ? 'AUTHORIZED' : 'CREATED',
      createdAt: new Date(),
    };

    this.store.payments.set(paymentId, payment);

    this.logger.log(
      `Payment created for booking ${dto.bookingId}: Amount ₹${dto.amount}, Mode ${dto.mode}`,
    );

    return {
      paymentId,
      providerOrderId: mockOrderId,
      amount: dto.amount,
      currency: 'INR',
      mode: dto.mode,
      status: payment.status,
      // Future scope for Razorpay client options
      key: 'rzp_test_MOCK_KEY_FUTURE_SCOPE',
    };
  }

  verifyPayment(bookingId: string, paymentId: string) {
    const payment = this.store.payments.get(paymentId);
    if (payment) {
      payment.status = 'CAPTURED';
      payment.providerPaymentId = `pay_${uuidv4().substring(0, 14)}`;
      payment.updatedAt = new Date();
    }

    return {
      success: true,
      status: 'CAPTURED',
      bookingId,
    };
  }
}

