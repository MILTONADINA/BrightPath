import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { requireSchoolCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { releaseOnStepUp } from '../../common/errors/step-up-refusal.exception';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import { requireIdempotencyKey } from '../lms-idempotency-header.helper';
import {
  GOVERNANCE_FAMILIES,
  type GovernanceFamily,
} from './lms-governance.dto';

export function governanceActor(req: AuthenticatedRequest, schoolId: string) {
  return {
    person: requestGrantPrincipalId(req),
    scope: { tenant_id: requestTenantId(req), organization_id: schoolId },
  };
}

export async function authorize(
  tx: Prisma.TransactionClient,
  req: AuthenticatedRequest,
  schoolId: string,
  family: GovernanceFamily,
) {
  const { person } = governanceActor(req, schoolId);
  const proof = await loadSessionAssurance(
    tx,
    person,
    req.user.sessionId ?? null,
  );
  await requireSchoolCapability(
    req,
    schoolId,
    `lms.governance.${family}.manage`,
    tx,
    proof.elevation !== null,
  ).catch(releaseOnStepUp);
}

/** Runs before the interceptor can return a stored answer. */
@Injectable()
export class LmsGovernanceGuard implements CanActivate {
  constructor(private readonly db: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<
      AuthenticatedRequest & {
        params: { family: GovernanceFamily };
        method: string;
        body?: { schoolId?: string; intentId?: string };
        headers: Record<string, string | string[] | undefined>;
        query: { schoolId?: string };
      }
    >();
    const family = req.params.family;
    const schoolId =
      req.method === 'POST' ? req.body?.schoolId : req.query.schoolId;
    try {
      if (
        !Object.hasOwn(GOVERNANCE_FAMILIES, family) ||
        typeof schoolId !== 'string' ||
        !isUUID(schoolId)
      )
        throw new ForbiddenException();
      // FR-018: a grant at a second school is not used while another one is the acting school.
      const acting = await requestAuthorizationSnapshot(this.db, req);
      if (acting?.leafSchoolId !== schoolId) throw new ForbiddenException();
      await authorize(this.db, req, schoolId, family);
      if (
        req.method === 'POST' &&
        requireIdempotencyKey(req.headers) !== req.body?.intentId
      )
        throw new ForbiddenException();
      return true;
    } catch (error) {
      if (error instanceof Error)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }
}
