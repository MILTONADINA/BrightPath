import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'crypto';
import type { Request } from 'express';

function safeEqual(left: string, right: string): boolean {
  const leftDigest = createHash('sha256').update(left).digest();
  const rightDigest = createHash('sha256').update(right).digest();
  return timingSafeEqual(leftDigest, rightDigest);
}

/**
 * Authenticates an existing BrightPath machine caller with the Supabase
 * service-role bearer that is already provisioned to both Edge and NestJS.
 * This guard is route-scoped: never attach it to user-facing controllers.
 */
@Injectable()
export class ServiceRoleBearerGuard implements CanActivate {
  private readonly logger = new Logger(ServiceRoleBearerGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) {
      this.logger.error(
        'SUPABASE_SERVICE_ROLE_KEY is not configured; refusing machine request.',
      );
      throw new UnauthorizedException('Machine endpoint is not configured');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const authorization = request.headers.authorization;
    if (
      typeof authorization !== 'string' ||
      !safeEqual(authorization, `Bearer ${secret}`)
    ) {
      this.logger.warn('Rejected unauthorized machine request');
      throw new UnauthorizedException('Invalid or missing machine credentials');
    }
    return true;
  }
}
