import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { BookingsService, CreateBookingDto } from './bookings.service';
import { BookingStatus } from '../../database/data-store';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('dispatch')
  createDispatchBooking(@Body() dto: any) {
    return this.bookingsService.createDispatchBooking(dto);
  }

  @Get('dispatch')
  getDispatchBookings(
    @Query('email') email?: string,
    @Query('phone') phone?: string,
  ) {
    return this.bookingsService.getDispatchBookings(email, phone);
  }

  @Post()
  createBooking(@Body() dto: CreateBookingDto) {
    return this.bookingsService.createBooking(dto);
  }

  @Get()
  getAllBookings(@Query('customerId') customerId?: string) {
    return this.bookingsService.getAllBookings(customerId);
  }

  @Get(':id')
  getBookingById(@Param('id') id: string) {
    return this.bookingsService.getBookingById(id);
  }

  @Post(':id/cancel')
  cancelBooking(@Param('id') id: string, @Body('reason') reason?: string) {
    return this.bookingsService.cancelBooking(id, reason);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: BookingStatus,
    @Body('otp') otp?: string,
    @Body('reason') reason?: string,
  ) {
    return this.bookingsService.updateBookingStatus(
      id,
      status,
      undefined,
      otp,
      reason,
    );
  }
}

