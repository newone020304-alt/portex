import { Controller, Post, Body, Get, Query } from '@nestjs/common';
import { AuthService, RequestOtpDto, VerifyOtpDto } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('otp/request')
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  @Post('otp/verify')
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Post('google')
  googleLogin(@Body('idToken') idToken: string) {
    return this.authService.googleLogin(idToken);
  }

  @Post('google/driver')
  googleDriverLogin(@Body('idToken') idToken: string) {
    return this.authService.googleDriverLogin(idToken);
  }

  @Post('driver/login')
  driverLogin(
    @Body('identifier') identifier?: string,
    @Body('phone') phone?: string,
    @Body('email') email?: string,
  ) {
    return this.authService.driverLogin(identifier || phone || email || '');
  }

  @Get('me')
  getMe(@Query('userId') userId: string) {
    return this.authService.getMe(userId);
  }
}

