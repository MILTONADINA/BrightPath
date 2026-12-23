import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './authenticated-request.interface';
import { findRecentSessionReauthProof } from './session-reauth-proof.helper';
import { reauthRequiredException } from './security-principal-threat.helper';
import { WEB_CEREMONIES_RUNTIME } from './web-ceremonies/web-ceremonies.runtime';
import { deriveCredentialChannel } from './web-credentials/credential-channel';
import {
  consumeInvitationElevation,
  invitationElevationRoute,
} from './web-credentials/invitation-elevation.helper';
import { elevationPurposeFor } from './web-credentials/elevation-purpose-routes';
import {
  requirePurposeElevation,
  type PurposeElevationRuntime,
} from './web-credentials/purpose-elevation.helper';

export { REAUTH_FRESHNESS_WINDOW_MS } from './session-reauth-proof.helper';

/**
 * Step-up guard for role-grant and other elevated routes.
 *
 * Feature 42 FR-009 / US-42.4: on the BFF_SESSION credential channel the
 * purpose-free reauth proof is NOT accepted. The route must be mapped in
 * ELEVATION_PURPOSE_ROUTES and the exact session must hold a live elevation
 * for that purpose (403 AUTH.ELEVATION.REQUIRED otherwise; an unmapped route
 * is denied). On the Bearer channel the existing behaviour is unchanged: a
 * freshness proof previously established by consumeFreshReauthProof().
 *
 * Feature 82 FR-007: an unauthenticated caller is 401; an authenticated caller
 * without a fresh proof bound to THIS session is the typed step-up denial
 * (403 AUTH.REAUTH.REQUIRED, details.stepUp = REAUTH_REQUIRED). A local
 * biometric unlock never reaches this table, so it can never satisfy it.
 */
@Injectable()
export class RecentReauthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly ceremonies: PurposeElevationRuntime | null = null,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (
      invitationElevationRoute(
        context.getClass()?.name,
        context.getHandler()?.name,
      )
    ) {
      await consumeInvitationElevation(
        this.ceremonies,
        context.switchToHttp().getRequest<Request>(),
        context.getClass()?.name,
        context.getHandler()?.name,
      );
      return true;
    }
    if (deriveCredentialChannel(request) === 'BFF_SESSION') {
      const purpose = elevationPurposeFor(
        context.getClass()?.name,
        context.getHandler()?.name,
      );
      await requirePurposeElevation(
        this.ceremonies ?? null,
        request as unknown as Request,
        purpose,
      );
      return true;
    }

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
