import { Injectable, UnauthorizedException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DataStore, UserRole } from '../../database/data-store';

export interface RequestOtpDto {
  phone: string;
  role?: UserRole;
}

export interface VerifyOtpDto {
  phone: string;
  otp: string;
  name?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private store = DataStore.getInstance();
  private pendingOtps: Map<string, { otp: string; expiresAt: Date; role: UserRole }> =
    new Map();

  requestOtp(dto: RequestOtpDto) {
    if (process.env.NODE_ENV === 'production') {
      throw new ServiceUnavailableException('Phone verification is unavailable until an SMS provider is configured');
    }
    const phone = dto.phone.trim();
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 min TTL
    const role = dto.role || UserRole.CUSTOMER;

    this.pendingOtps.set(phone, { otp, expiresAt, role });
    this.logger.log(`[Development OTP] ${phone}: ${otp}`);

    return {
      success: true,
      message: 'Development OTP generated. No SMS was sent.',
      phone,
      debugOtp: otp, // surfaced for convenient automated testing & UI dev
    };
  }

  verifyOtp(dto: VerifyOtpDto) {
    const phone = dto.phone.trim();
    const challenge = this.pendingOtps.get(phone);

    if (!challenge || challenge.expiresAt.getTime() < Date.now() || challenge.otp !== dto.otp) {
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    let user = this.store.users.find((u) => u.phone === phone);
    if (!user) {
      user = {
        id: uuidv4(),
        phone,
        name: dto.name || 'Portex Customer',
        email: `${phone.replace(/\D/g, '')}@portex.user`,
        role: challenge?.role || UserRole.CUSTOMER,
        isActive: true,
        createdAt: new Date(),
      };
      this.store.users.push(user);
    }

    this.pendingOtps.delete(phone);

    // Generate JWT Access & Refresh Tokens
    const accessToken = `ptx_acc_${Buffer.from(
      JSON.stringify({ sub: user.id, phone: user.phone, role: user.role }),
    ).toString('base64')}`;
    const refreshToken = `ptx_ref_${uuidv4()}`;

    // If driver, link driver profile
    let driverProfile = null;
    if (user.role === UserRole.DRIVER) {
      driverProfile = this.store.driverProfiles.find((d) => d.userId === user.id);
    }

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        email: user.email,
        role: user.role,
        driverProfileId: driverProfile?.id,
      },
    };
  }

  async googleLogin(idToken: string) {
    if (!idToken) {
      throw new UnauthorizedException('Missing Google ID token');
    }

    let payload: any = null;
    try {
      const tokenInfoUrl = new URL('https://oauth2.googleapis.com/tokeninfo');
      tokenInfoUrl.searchParams.set('id_token', idToken);
      const res = await fetch(tokenInfoUrl);
      if (!res.ok) {
        throw new Error('Invalid token response from Google');
      }
      payload = await res.json();
    } catch (err) {
      this.logger.warn(`Failed to verify Google token with tokeninfo: ${err}`);
      throw new UnauthorizedException('Google ID token verification failed');
    }

    const expectedAudience =
      process.env.GOOGLE_CLIENT_ID ||
      '869561671973-olrjtak4r3ree7en5atk0ame0nhvotm0.apps.googleusercontent.com';
    if (
      !payload?.email ||
      !payload?.sub ||
      payload.aud !== expectedAudience ||
      ![true, 'true'].includes(payload.email_verified)
    ) {
      throw new UnauthorizedException('Google token is invalid for this app or the email is not verified');
    }

    const email = payload.email.toLowerCase();
    const name = payload.name || payload.given_name || 'Google User';
    const picture = payload.picture || null;
    const googleId = payload.sub;

    let user = this.store.users.find((u) => u.email === email);
    if (!user) {
      user = {
        id: uuidv4(),
        phone: payload.phone_number || '',
        name,
        email,
        role: UserRole.CUSTOMER,
        isActive: true,
        createdAt: new Date(),
      };
      this.store.users.push(user);
    }

    const accessToken = `ptx_acc_${Buffer.from(
      JSON.stringify({ sub: user.id, email: user.email, role: user.role }),
    ).toString('base64')}`;
    const refreshToken = `ptx_ref_${uuidv4()}`;

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        email: user.email,
        picture,
        role: user.role,
        googleId,
        isVerified: true,
      },
    };
  }

  getMe(userId: string) {
    const user = this.store.users.find((u) => u.id === userId);
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }
}

