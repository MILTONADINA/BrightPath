import type { Prisma } from '@prisma/client';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import {
  grantsAt,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import { DomainException, ErrorCode } from '../common/errors';
import { beforeWrite } from '../common/errors/before-write.helper';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';

type Db = Prisma.TransactionClient;
type Principal = { actorId: string; tenantId: string; organizationId: string };

/** The session identifier stays in the server-side closure, not the actor view. */
export function academicWriteAuthority(
  actor: Principal,
  capabilities: readonly RoleCapability[],
  sessionId: string | null,
) {
  return async (tx: Db): Promise<void> => {
    const { tenantId, organizationId, actorId } = actor;
    await lockSchoolGrants(tx, tenantId, organizationId);
    const now = await databaseNow(tx);
    if (!now) throw denied();
    const held = grantsAt(
      await schoolCapabilityGrants(tx, {
        tenantId,
        principalId: actorId,
        capabilities,
        now,
      }),
      organizationId,
    );
    if (!held.length) throw denied();
    // The administrator duty needs the provider session's live elevation,
    // not a role label or an assurance flag copied before the lock wait.
    if (
      held.some((g) => g.role === 'school_administrator') &&
      !(await loadSessionElevation(tx, actorId, sessionId))
    ) {
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Verify your second factor before continuing.',
      );
    }
  };
}

function denied() {
  return new DomainException(
    ErrorCode.ACADEMIC_CAPABILITY_NOT_GRANTED,
    'You are not authorized for this operation',
  );
}

export interface AcademicWriteAuthority {
  readonly requireWriteGrant?: (tx: Db) => Promise<void>;
}

export function checkAcademicWrite(tx: Db, actor: AcademicWriteAuthority) {
  return beforeWrite(async () => {
    if (!actor.requireWriteGrant) throw denied();
    await actor.requireWriteGrant(tx);
  });
}
