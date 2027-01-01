import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { EmploymentCapability } from '../common/capabilities/employment-relationships.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { storedAnswer } from '../common/interceptors/stored-answer.helper';
import type { EmploymentTx } from './employment-relationships.helper';

/** Who acts, and in which provider session. */
export interface EmploymentActor {
  tenantId: string;
  actorId: string;
  sessionId: string | null;
}

export function sessionOf(req: RoleScopedRequest): string | null {
  return (req.user as { sessionId?: string } | undefined)?.sessionId ?? null;
}

export function employmentActor(req: RoleScopedRequest): EmploymentActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
    sessionId: sessionOf(req),
  };
}

function refused(): ForbiddenException {
  return new ForbiddenException({
    code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
    message: 'You do not have access to this information.',
  });
}

/**
 * Inside the writing transaction: takes the school's grant lock, then reads the
 * session's second factor and the live grant again. The request's snapshot is
 * not proof after a wait.
 */
export async function fenceEmploymentWrite(
  tx: EmploymentTx,
  actor: EmploymentActor,
  organizationId: string,
  capability: EmploymentCapability,
): Promise<void> {
  await lockSchoolGrants(tx, actor.tenantId, organizationId);
  const { elevation } = await loadSessionAssurance(
    tx,
    actor.actorId,
    actor.sessionId,
  );
  const held = await holdsCapability(
    actor.tenantId,
    organizationId,
    capability,
    actor.actorId,
    new Date(),
    tx,
    elevation !== null,
  );
  if (!held) throw refused();
}

/** A stored answer is released only to a person who still holds the grant at its school. */
export function employmentReplayView(
  capability: (answer: { partition?: string }) => EmploymentCapability,
): ReplayView {
  return async (prisma, tenantId, cached) => {
    const answer = storedAnswer(cached) as {
      organization_id?: string;
      acted_by?: string;
      partition?: string;
    } | null;
    const held =
      !!tenantId &&
      !!answer?.organization_id &&
      !!answer.acted_by &&
      (await holdsCapability(
        tenantId,
        answer.organization_id,
        capability(answer),
        answer.acted_by,
        new Date(),
        prisma,
      ));
    if (!held) throw refused();
    return cached;
  };
}

/** True when the signed-in person is the person on this staff record. */
export async function isOwnStaffRecord(
  tx: EmploymentTx,
  tenantId: string,
  staffIds: string[],
  actorId: string,
): Promise<boolean> {
  const own = await tx.staff.findFirst({
    where: {
      tenant_id: tenantId,
      id: { in: staffIds },
      OR: [{ user_id: actorId }, { profile_id: actorId }],
    },
    select: { id: true },
  });
  return own !== null;
}

export function ownCaseRefused(): ForbiddenException {
  return new ForbiddenException({
    code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
    message: 'You cannot act on your own staff record.',
  });
}
