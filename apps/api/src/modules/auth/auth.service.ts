import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DataStore, UserRole } from '../../database/data-store';
import { PrismaService } from '../../database/prisma.service';
import { createHmac } from 'crypto';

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

  constructor(private readonly prisma: PrismaService) {}

  private signDriverToken(claims: Record<string, string>) {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new ServiceUnavailableException('Driver authentication is not configured.');
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const head = encode({ alg: 'HS256', typ: 'JWT' });
    const body = encode({ ...claims, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 });
    const input = `${head}.${body}`;
    return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`;
  }

  createDriverAccessToken(userId: string, driverId: string) {
    return this.signDriverToken({ sub: userId, role: 'DRIVER', driverId });
  }

  async verifyGoogleIdToken(idToken: string) {
    if (!idToken) throw new UnauthorizedException('Missing Google ID token');
    try {
      const url = new URL('https://oauth2.googleapis.com/tokeninfo');
      url.searchParams.set('id_token', idToken);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Token rejected');
      const claims: any = await response.json();
      if (!claims.sub || !claims.email || claims.aud !== process.env.GOOGLE_CLIENT_ID || ![true, 'true'].includes(claims.email_verified)) throw new Error('Invalid audience or unverified email');
      return claims;
    } catch {
      throw new UnauthorizedException('Google ID token is invalid for the configured client.');
    }
  }

  private formatDatabaseDriver(profile: any, completedTrips: number) {
    const vehicle = profile.vehicles?.[0];
    return {
      id: profile.id,
      userId: profile.user.id,
      name: profile.user.name || '',
      phone: profile.user.phone || '',
      email: profile.user.email || '',
      isOnline: profile.isOnline,
      currentLat: profile.currentLat ? Number(profile.currentLat) : undefined,
      currentLng: profile.currentLng ? Number(profile.currentLng) : undefined,
      lastLocationAt: profile.lastLocationAt?.toISOString(),
      drivingLicenseNumber: profile.licenseRef || undefined,
      status: profile.status,
      rating: 5,
      totalTrips: completedTrips,
      partner: { id: profile.partner.id, name: profile.partner.displayName },
      vehicle: vehicle
        ? {
            id: vehicle.id,
            registrationNumber: vehicle.registrationNumber,
            model: vehicle.registrationNumber,
            type: vehicle.type,
            capacityKg: vehicle.capacityKg,
            status: vehicle.status,
          }
        : undefined,
    };
  }

  private async ensureDefaultOnlineDriver(profile: any) {
    if (
      !this.prisma.isConnected ||
      process.env.REQUIRE_ADMIN_APPROVAL === 'true' ||
      (profile.status !== 'PENDING' && profile.status !== 'APPROVED')
    ) {
      return profile;
    }

    const now = new Date();
    const needsPartnerApprove = profile.partner?.status === 'PENDING';
    const needsVehicleActivate = (profile.vehicles || []).some((v: any) => v.status === 'PENDING');
    const needsProfileUpdate =
      profile.status === 'PENDING' ||
      !profile.isOnline ||
      profile.currentLat === null ||
      profile.currentLng === null ||
      !profile.lastLocationAt;

    if (!needsPartnerApprove && !needsVehicleActivate && !needsProfileUpdate) {
      return profile;
    }

    if (needsPartnerApprove && profile.partner?.id) {
      await this.prisma.fleetPartner
        .update({ where: { id: profile.partner.id }, data: { status: 'APPROVED' } })
        .catch(() => undefined);
    }
    if (needsVehicleActivate) {
      await this.prisma.vehicle
        .updateMany({
          where: { currentDriverId: profile.id, status: 'PENDING' },
          data: { status: 'ACTIVE' },
        })
        .catch(() => undefined);
    }

    const lat = profile.currentLat !== null && profile.currentLat !== undefined ? profile.currentLat : 28.6139;
    const lng = profile.currentLng !== null && profile.currentLng !== undefined ? profile.currentLng : 77.209;
    await this.prisma.driverProfile
      .update({
        where: { id: profile.id },
        data: {
          status: 'APPROVED',
          isOnline: true,
          ...(profile.status === 'PENDING' ? { approvedAt: now } : {}),
          currentLat: lat,
          currentLng: lng,
          lastLocationAt: now,
        },
      })
      .catch(() => undefined);

    return (
      (await this.prisma.driverProfile.findUnique({
        where: { id: profile.id },
        include: { user: true, vehicles: true, partner: true },
      })) || {
        ...profile,
        status: 'APPROVED',
        isOnline: true,
        currentLat: lat,
        currentLng: lng,
        lastLocationAt: now,
        partner: profile.partner ? { ...profile.partner, status: 'APPROVED' } : profile.partner,
        vehicles: (profile.vehicles || []).map((v: any) =>
          v.status === 'PENDING' ? { ...v, status: 'ACTIVE' } : v,
        ),
      }
    );
  }

  async googleDriverLogin(idToken: string) {
    if (!this.prisma.isConnected) throw new ServiceUnavailableException('Driver sign-in requires the configured database.');
    const claims = await this.verifyGoogleIdToken(idToken);
    const user = await this.prisma.user.findUnique({ where: { email: String(claims.email).toLowerCase() }, include: { driverProfile: { include: { user: true, vehicles: true, partner: true } } } });
    if (!user?.driverProfile) return { registrationRequired: true, identity: { email: String(claims.email).toLowerCase(), name: claims.name || claims.given_name || '', picture: claims.picture || '' } };
    const profile = await this.ensureDefaultOnlineDriver(user.driverProfile);
    const completedTrips = await this.prisma.assignment.count({ where: { driverId: profile.id, status: 'COMPLETED' } });
    return {
      registrationRequired: false,
      accessToken: this.signDriverToken({ sub: user.id, role: 'DRIVER', driverId: profile.id }),
      driver: this.formatDatabaseDriver(profile, completedTrips),
    };
  }

  async driverLogin(identifier: string) {
    const trimmed = identifier?.trim() || '';
    if (!trimmed) {
      throw new BadRequestException('Enter your registered mobile number, email, or Driver ID.');
    }

    const digits = trimmed.replace(/\D/g, '');
    const last10 = digits.length >= 10 ? digits.slice(-10) : '';
    const phoneCandidates = Array.from(
      new Set(
        [
          trimmed,
          last10 ? `+91${last10}` : '',
          last10,
          digits ? `+${digits}` : '',
        ].filter(Boolean),
      ),
    );
    const emailLower = trimmed.toLowerCase();

    if (this.prisma.isConnected) {
      const include = { user: true, vehicles: true, partner: true };
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
      let profile: any = null;

      if (isUuid) {
        profile = await this.prisma.driverProfile.findUnique({ where: { id: trimmed }, include });
      }
      if (!profile && trimmed.includes('@')) {
        const user = await this.prisma.user.findUnique({
          where: { email: emailLower },
          include: { driverProfile: { include } },
        });
        profile = user?.driverProfile || null;
      }
      if (!profile && phoneCandidates.length > 0) {
        for (const candidate of phoneCandidates) {
          const user = await this.prisma.user.findUnique({
            where: { phone: candidate },
            include: { driverProfile: { include } },
          });
          if (user?.driverProfile) {
            profile = user.driverProfile;
            break;
          }
        }
      }

      if (!profile?.user) {
        throw new UnauthorizedException(
          'No registered driver account matched that mobile number, email, or Driver ID.',
        );
      }
      if (profile.user.isActive === false) {
        throw new UnauthorizedException('This driver account is disabled.');
      }

      const activeProfile = await this.ensureDefaultOnlineDriver(profile);
      const completedTrips = await this.prisma.assignment.count({
        where: { driverId: activeProfile.id, status: 'COMPLETED' },
      });
      return {
        registrationRequired: false,
        accessToken: this.signDriverToken({
          sub: activeProfile.user.id,
          role: 'DRIVER',
          driverId: activeProfile.id,
        }),
        driver: this.formatDatabaseDriver(activeProfile, completedTrips),
      };
    }

    const profile = this.store.driverProfiles.find((p) => {
      if (p.id === trimmed) return true;
      const user = this.store.users.find((u) => u.id === p.userId);
      if (!user) return false;
      if (user.email?.toLowerCase() === emailLower) return true;
      if (phoneCandidates.includes(user.phone)) return true;
      if (last10 && user.phone.replace(/\D/g, '').endsWith(last10)) return true;
      return false;
    });

    if (!profile) {
      throw new UnauthorizedException(
        'No registered driver account matched that mobile number, email, or Driver ID.',
      );
    }
    const user = this.store.users.find((u) => u.id === profile.userId);
    const vehicle = this.store.vehicles.find((v) => v.currentDriverId === profile.id);
    const partner = this.store.fleetPartners.find((pt) => pt.id === profile.partnerId);

    if (
      process.env.REQUIRE_ADMIN_APPROVAL !== 'true' &&
      (profile.status === 'PENDING' || profile.status === 'APPROVED')
    ) {
      profile.status = 'APPROVED';
      profile.isOnline = true;
      profile.lastLocationAt = new Date();
      if (vehicle && vehicle.status === 'PENDING') vehicle.status = 'ACTIVE';
      if (partner && partner.status === 'PENDING') partner.status = 'APPROVED';
    }

    return {
      registrationRequired: false,
      accessToken: this.signDriverToken({
        sub: profile.userId,
        role: 'DRIVER',
        driverId: profile.id,
      }),
      driver: {
        id: profile.id,
        userId: profile.userId,
        name: user?.name || '',
        phone: user?.phone || '',
        email: user?.email || '',
        isOnline: profile.isOnline,
        currentLat: profile.currentLat,
        currentLng: profile.currentLng,
        lastLocationAt: profile.lastLocationAt?.toISOString(),
        drivingLicenseNumber: profile.drivingLicenseNumber,
        status: profile.status,
        rating: profile.rating,
        totalTrips: profile.totalTrips,
        partner: partner ? { id: partner.id, name: partner.displayName } : undefined,
        vehicle,
      },
    };
  }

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
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Customer sign-in requires the configured PostgreSQL database.');
    }
    const payload = await this.verifyGoogleIdToken(idToken);
    const email = String(payload.email).toLowerCase();
    const name = payload.name || payload.given_name || 'Google User';
    const picture = payload.picture || null;
    const googleId = payload.sub;
    let user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.isActive) throw new UnauthorizedException('This Portex account is disabled.');
    if (user) {
      user = await this.prisma.user.update({ where: { id: user.id }, data: { name: name || user.name } });
    } else {
      user = await this.prisma.user.create({
        data: {
          phone: `google:${googleId}`,
          name,
          email,
          role: UserRole.CUSTOMER,
        },
      });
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

