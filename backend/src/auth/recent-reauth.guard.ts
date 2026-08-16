import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './authenticated-request.interface';
import {
  findRecentSessionReauthProof,
  REAUTH_FRESHNESS_WINDOW_MS,
} from './session-reauth-proof.helper';

export { REAUTH_FRESHNESS_WINDOW_MS } from './session-reauth-proof.helper';

/** Require freshness previously established by consumeFreshReauthProof(). */
@Injectable()
export class RecentReauthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.user?.sub;
    const tenantId = request.user?.tenant_id;
    const sessionId = request.user?.sessionId;
    if (!userId || !tenantId || !sessionId) {
      throw new UnauthorizedException('Recent re-authentication required');
    }

    const proof = await findRecentSessionReauthProof(this.prisma, {
      tenantId,
      userId,
      sessionId,
    });
    if (!proof) {
      throw new UnauthorizedException('Recent re-authentication required');
    }

    return true;
  }
}
