import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { AdminService } from './admin.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  getDashboard() {
    return this.adminService.getDashboardMetrics();
  }

  @Post('dispatch/:bookingId/assign')
  manualAssign(
    @Param('bookingId') bookingId: string,
    @Body('driverId') driverId: string,
  ) {
    return this.adminService.manualAssign(bookingId, driverId);
  }

  @Get('settlements')
  getSettlements() {
    return this.adminService.getSettlements();
  }
}

