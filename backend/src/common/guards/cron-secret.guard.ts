import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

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
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      this.logger.error('CRON_SECRET is not configured; refusing request.');
      throw new UnauthorizedException('Cron endpoint is not configured');
    }

    const authorization = req.headers['authorization'];
    if (authorization !== `Bearer ${secret}`) {
      this.logger.warn('Rejected unauthorized cron request');
      throw new UnauthorizedException('Invalid or missing cron credentials');
    }
    return true;
  }
}
