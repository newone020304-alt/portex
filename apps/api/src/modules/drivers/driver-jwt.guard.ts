import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';

@Injectable()
export class DriverJwtGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    if (context.getHandler().name === 'registerDriver') return true;
    const token = String(request.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const parts = token.split('.');
    const secret = process.env.JWT_SECRET;
    if (!secret || parts.length !== 3) throw new UnauthorizedException('Driver sign-in is required.');
    const input = `${parts[0]}.${parts[1]}`;
    const expected = createHmac('sha256', secret).update(input).digest();
    let supplied: Buffer;
    try { supplied = Buffer.from(parts[2], 'base64url'); } catch { throw new UnauthorizedException('Invalid driver session.'); }
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) throw new UnauthorizedException('Invalid driver session.');
    try {
      const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
      if (claims.role !== 'DRIVER' || !claims.driverId || claims.exp <= Date.now() / 1000) throw new Error('invalid');
      request.driver = claims;
      const requestedId = request.query?.driverId || request.body?.driverId;
      if (requestedId && requestedId !== claims.driverId) throw new UnauthorizedException('This driver session cannot access another profile.');
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Invalid driver session.');
    }
  }
}
