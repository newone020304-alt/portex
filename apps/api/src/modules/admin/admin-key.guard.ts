import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';

@Injectable()
export class AdminKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.ADMIN_API_KEY?.trim();
    if (!expected) return true;

    const request = context.switchToHttp().getRequest();
    const headerKey = String(request.headers['x-admin-key'] || '').trim();
    const bearer = String(request.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const supplied = headerKey || bearer;

    if (!supplied) {
      throw new UnauthorizedException('Operator key is required.');
    }

    const expectedBuf = Buffer.from(expected);
    const suppliedBuf = Buffer.from(supplied);
    if (expectedBuf.length !== suppliedBuf.length || !timingSafeEqual(expectedBuf, suppliedBuf)) {
      throw new UnauthorizedException('Invalid operator key.');
    }

    return true;
  }
}
