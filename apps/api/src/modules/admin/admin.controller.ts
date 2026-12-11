import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminKeyGuard } from './admin-key.guard';

@Controller('admin')
@UseGuards(AdminKeyGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  getDashboard() {
    return this.adminService.getDashboardMetrics();
  }

  @Post('drivers/:driverId/approve')
  approveDriver(@Param('driverId') driverId: string) {
    return this.adminService.reviewDriver(driverId, 'APPROVE');
  }

  @Post('drivers/:driverId/reject')
  rejectDriver(@Param('driverId') driverId: string) {
    return this.adminService.reviewDriver(driverId, 'REJECT');
  }

  @Post('drivers/:driverId/suspend')
  suspendDriver(@Param('driverId') driverId: string) {
    return this.adminService.reviewDriver(driverId, 'SUSPEND');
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

