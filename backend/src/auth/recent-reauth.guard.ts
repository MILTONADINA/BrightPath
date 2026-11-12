import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './authenticated-request.interface';
import { findRecentSessionReauthProof } from './session-reauth-proof.helper';
import { reauthRequiredException } from './security-principal-threat.helper';

export { REAUTH_FRESHNESS_WINDOW_MS } from './session-reauth-proof.helper';

/**
 * Require freshness previously established by consumeFreshReauthProof().
 *
 * Feature 82 FR-007: an unauthenticated caller is 401; an authenticated caller
 * without a fresh proof bound to THIS session is the typed step-up denial
 * (403 AUTH.REAUTH.REQUIRED, details.stepUp = REAUTH_REQUIRED). A local
 * biometric unlock never reaches this table, so it can never satisfy it.
 */
@Injectable()
export class RecentReauthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.user?.sub;
    const tenantId = request.user?.tenant_id;
    const sessionId = request.user?.sessionId;
    if (!userId || !tenantId) {
      throw new UnauthorizedException('Recent re-authentication required');
    }
    if (!sessionId) throw reauthRequiredException();

    const proof = await findRecentSessionReauthProof(this.prisma, {
      tenantId,
      userId,
      sessionId,
    });
    if (!proof) throw reauthRequiredException();

    return true;
  }
}
