import { Controller, Post, Body, Param } from '@nestjs/common';
import { PaymentsService, CreatePaymentOrderDto } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('order')
  createPaymentOrder(@Body() dto: CreatePaymentOrderDto) {
    return this.paymentsService.createPaymentOrder(dto);
  }

  @Post(':bookingId/verify')
  verifyPayment(
    @Param('bookingId') bookingId: string,
    @Body('paymentId') paymentId: string,
  ) {
    return this.paymentsService.verifyPayment(bookingId, paymentId);
  }
}

