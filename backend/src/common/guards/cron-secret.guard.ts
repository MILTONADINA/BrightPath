import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { configuredCronSecret } from '../cron-authentication-health.helper';

/**
 * Constant-time string equality. Compares byte buffers with timingSafeEqual so
 * the CRON_SECRET bearer check does not leak per-byte match progress via the
 * early-exit timing of `!==`. The length check leaks only the length (never the
 * secret bytes), which is standard for this pattern.
 */
function safeStringEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Guards internal endpoints triggered by an external scheduler (Vercel Cron).
 *
 * Vercel automatically attaches `Authorization: Bearer <CRON_SECRET>` to cron
 * invocations when CRON_SECRET is set on the project; any caller must present
 * the same bearer. Fail-closed: if CRON_SECRET is unset the endpoint is refused
 * rather than left open. Shared by the job-drain and scheduled-task endpoints
 * (these run as Vercel Cron paths now that the backend is serverless and cannot
 * host in-process @Cron schedulers).
 */
@Injectable()
export class CronSecretGuard implements CanActivate {
  private readonly logger = new Logger(CronSecretGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const secret = configuredCronSecret();
    if (!secret) {
      this.logger.error('CRON_SECRET is not configured; refusing request.');
      throw new UnauthorizedException('Cron endpoint is not configured');
    }

    const authorization = req.headers['authorization'];
    if (
      typeof authorization !== 'string' ||
      !safeStringEqual(authorization, `Bearer ${secret}`)
    ) {
      this.logger.warn('Rejected unauthorized cron request');
      throw new UnauthorizedException('Invalid or missing cron credentials');
    }
    return true;
  }
}
