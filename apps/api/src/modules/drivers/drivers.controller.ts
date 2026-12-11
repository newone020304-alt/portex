import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DriversService } from './drivers.service';
import { BookingStatus } from '../../database/data-store';
import { DriverJwtGuard } from './driver-jwt.guard';

@Controller('drivers')
@UseGuards(DriverJwtGuard)
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get('profile')
  getDriverProfile(@Query('driverId') driverId?: string) {
    return this.driversService.getDriverProfile(driverId);
  }

  @Patch('availability')
  setAvailability(
    @Body('driverId') driverId: string,
    @Body('isOnline') isOnline: boolean,
    @Body('latitude') latitude?: number,
    @Body('longitude') longitude?: number,
  ) {
    return this.driversService.setAvailability(
      driverId,
      isOnline,
      latitude,
      longitude,
    );
  }

  @Get('offers')
  getPendingOffers(@Query('driverId') driverId: string) {
    return this.driversService.getPendingOffers(driverId);
  }

  @Post('offers/:id/accept')
  acceptOffer(
    @Param('id') assignmentId: string,
    @Body('driverId') driverId: string,
  ) {
    return this.driversService.acceptOffer(assignmentId, driverId);
  }

  @Post('offers/:id/reject')
  rejectOffer(
    @Param('id') assignmentId: string,
    @Body('driverId') driverId: string,
  ) {
    return this.driversService.rejectOffer(assignmentId, driverId);
  }

  @Get('trips/active')
  getActiveTrip(@Query('driverId') driverId: string) {
    return this.driversService.getActiveTrip(driverId);
  }

  @Get('trips')
  getDriverTrips(@Query('driverId') driverId: string) {
    return this.driversService.getDriverTrips(driverId);
  }

  @Post('trips/:id/status')
  updateTripStatus(
    @Param('id') bookingId: string,
    @Body('driverId') driverId: string,
    @Body('status') status: BookingStatus,
    @Body('otp') otp?: string,
  ) {
    return this.driversService.updateTripStatus(
      bookingId,
      driverId,
      status,
      otp,
    );
  }

  @Post('trips/:id/location')
  streamGpsLocation(
    @Param('id') bookingId: string,
    @Body('driverId') driverId: string,
    @Body('latitude') latitude: number,
    @Body('longitude') longitude: number,
    @Body('speed') speed?: number,
    @Body('heading') heading?: number,
  ) {
    return this.driversService.streamGpsLocation(
      bookingId,
      driverId,
      latitude,
      longitude,
      speed,
      heading,
    );
  }

  @Post('location')
  updateLiveLocation(
    @Body('driverId') driverId: string,
    @Body('latitude') latitude: number,
    @Body('longitude') longitude: number,
    @Body('speed') speed?: number,
    @Body('heading') heading?: number,
  ) {
    return this.driversService.streamGpsLocation('', driverId, latitude, longitude, speed, heading);
  }

  @Get('earnings')
  getEarnings(@Query('driverId') driverId: string) {
    return this.driversService.getEarnings(driverId);
  }

  @Post('register')
  registerDriver(
    @Body()
    body: {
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
    },
  ) {
    return this.driversService.registerDriver(body);
  }
}

