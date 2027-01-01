/**
 * Feature 31 US-31.8: admits a release route only to a person whose stored
 * school grant holds the capability, with the session's second factor read now.
 * No role label is read and a support session is refused. Runs before the
 * idempotency replay, so a stored answer passes it too.
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { loadSessionElevation } from '../../../auth/mfa-session-proof.helper';
import { schoolsHolding } from '../../../auth/role-grants/school-capability-schools.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../../common/request-identity';
import { PrismaService } from '../../../prisma/prisma.service';

export const REPORT_CARD_RELEASE_CAPABILITY =
  'record-boundaries.report-card.release';

export interface ReleaseRequest {
  user?: { sub?: string | null; sessionId?: string | null };
  body?: { organization_id?: unknown };
  query?: { organization_id?: unknown };
  releaseAccess?: ReleaseAccess;
}

export interface ReleaseAccess {
  tenantId: string;
  actorId: string;
  sessionId: string | null;
  schools: string[];
}

@Injectable()
export class ReportCardReleaseGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ReleaseRequest>();
    try {
      const actorId = requestGrantPrincipalId(request);
      const tenantId = requestTenantId(request);
      const sessionId = request.user?.sessionId ?? null;
      const proof = await loadSessionElevation(this.prisma, actorId, sessionId);
      const schools = await schoolsHolding(
        tenantId,
        actorId,
        REPORT_CARD_RELEASE_CAPABILITY,
        new Date(),
        this.prisma,
        proof !== null,
      );
      if (schools.length === 0)
        throw new ForbiddenException({ code: 'OPERATION.NOT_PERMITTED' });
      const named =
        request.body?.organization_id ?? request.query?.organization_id;
      if (named !== undefined && !schools.includes(named as string))
        throw new NotFoundException({ code: 'REPORT_CARD_RUN_NOT_FOUND' });
      request.releaseAccess = { tenantId, actorId, sessionId, schools };
      return true;
    } catch (error) {
      if (typeof error === 'object' && error !== null)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }
}
