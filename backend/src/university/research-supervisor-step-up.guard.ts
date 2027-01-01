import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import type { Request } from 'express';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { findRecentSessionReauthProof } from '../auth/session-reauth-proof.helper';
import { reauthRequiredException } from '../auth/security-principal-threat.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import {
  requirePurposeElevation,
  type PurposeElevationRuntime,
} from '../auth/web-credentials/purpose-elevation.helper';
import { PrismaService } from '../prisma/prisma.service';
import { researchAuthorityContext } from './research-impersonation.helper';

/** FR-033: a refused proof precedes the handler and every business write. */
@Injectable()
export class ResearchSupervisorStepUpGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null = null,
  ) {}
  async canActivate(context: ExecutionContext) {
    const request = context
      .switchToHttp()
      .getRequest<RoleScopedRequest & Request>();
    const { tenantId, userId } = researchAuthorityContext(request);
    try {
      if (deriveCredentialChannel(request) === 'BFF_SESSION') {
        await requirePurposeElevation(this.runtime, request, 'ROLE_GRANT');
      } else {
        const sessionId = request.user?.sessionId;
        if (
          !sessionId ||
          !(await findRecentSessionReauthProof(this.prisma, {
            tenantId,
            userId,
            sessionId,
          }))
        )
          throw reauthRequiredException();
      }
    } catch (error) {
      if (error instanceof Error)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
    return true;
  }
}
