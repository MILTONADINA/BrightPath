import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './authenticated-request.interface';
import { findIdentityById } from './auth-identity.helpers';
import { REAUTH_PROOF_CLOCK_SKEW_SECONDS } from './auth-reauth-proof.helper';

/** Matches the established portal step-up session window. */
export const REAUTH_FRESHNESS_WINDOW_MS = 15 * 60 * 1000;

/** Require freshness previously established by consumeFreshReauthProof(). */
@Injectable()
export class RecentReauthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.user?.sub;
    const tenantId = request.user?.tenant_id;
    if (!userId || !tenantId) {
      throw new UnauthorizedException('Recent re-authentication required');
    }

    const identity = await findIdentityById(this.prisma, tenantId, userId);
    const timestamp = identity?.last_reauth_at?.getTime();
    const ageMs =
      timestamp === undefined
        ? Number.POSITIVE_INFINITY
        : Date.now() - timestamp;
    const futureSkewMs = REAUTH_PROOF_CLOCK_SKEW_SECONDS * 1000;
    if (ageMs > REAUTH_FRESHNESS_WINDOW_MS || ageMs < -futureSkewMs) {
      throw new UnauthorizedException('Recent re-authentication required');
    }

    return true;
  }
}
