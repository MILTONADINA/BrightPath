import { ForbiddenException, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { requireSchoolCapability } from '../../auth/role-grants/school-capability-holding.helper';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { releaseOnStepUp } from '../../common/errors/step-up-refusal.exception';
import { requestGrantPrincipalId } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import { researchAuthorityContext } from '../research-impersonation.helper';
import { requireResearchApprover } from '../university-research-named-approver.helper';
import { policyRefusal, type PolicyFamily } from './policy-values.helper';

export type PolicyCapability =
  | 'university.research_policy.draft'
  | 'university.research_policy.publish'
  | 'university.research_policy.read';

type Db = Prisma.TransactionClient | PrismaService;

/**
 * FR-029: the stored grant and this session's second factor, read from the
 * database as they stand now. The request's own snapshot is no proof after a
 * wait on a lock.
 */
export function livePolicyAuthority(
  request: RoleScopedRequest,
  organizationId: string,
  capability: PolicyCapability,
) {
  return async (db: Db) => {
    const proof = await loadSessionAssurance(
      db,
      requestGrantPrincipalId(request),
      request.user?.sessionId ?? null,
    );
    await requireSchoolCapability(
      request,
      organizationId,
      capability,
      db,
      proof.elevation !== null,
    ).catch(releaseOnStepUp);
  };
}

export type LivePolicyAuthority = ReturnType<typeof livePolicyAuthority>;

/** The acting school narrows every read and write, also with grants at two. */
export async function assertActingPolicySchool(
  prisma: PrismaService,
  request: RoleScopedRequest,
  organizationId: string,
) {
  const acting = await requestAuthorizationSnapshot(prisma, request);
  if (acting?.leafSchoolId !== organizationId)
    throw new ForbiddenException({
      code: 'RESEARCH.POLICY.NOT_ACTING_SCHOOL',
      message: 'Switch to that school to work with its policies',
    });
}

/**
 * Every refusal of a policy write is thrown before its transaction commits, so
 * the caller's key is released and the same intent can run again.
 */
export function refusedWithoutEffect(error: unknown): never {
  if (error instanceof HttpException)
    Object.assign(error, { provenNoEffect: true });
  throw error;
}

/** A stored answer passes the same live reads as the act that wrote it. */
export function policyReplayView(capability: PolicyCapability): ReplayView {
  return async (prisma, _tenantId, cached, request) => {
    const req = request as unknown as RoleScopedRequest;
    const { tenantId, userId } = researchAuthorityContext(req);
    const { organization_id } = request.body as { organization_id: string };
    await assertActingPolicySchool(prisma, req, organization_id);
    await livePolicyAuthority(req, organization_id, capability)(prisma);
    if (capability === 'university.research_policy.publish')
      await requireResearchApprover(prisma, {
        tenantId,
        organizationId: organization_id,
        family: request.params.family as PolicyFamily,
        personId: userId,
      });
    return cached;
  };
}

/** P2028: the wait for the school lock outlived the transaction. */
export function lockWaitRefused(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2028'
  )
    policyRefusal(
      'RESEARCH.POLICY.VERSION_CONFLICT',
      'Another decision was being recorded. Reload and try again.',
    );
  throw error;
}
