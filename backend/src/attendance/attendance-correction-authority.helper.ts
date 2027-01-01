// BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rules 16-19).
// What the guard proved before the wait does not count: a write takes the school
// grant lock and reads the grant, the class relationship and the session's second
// factor again in its own transaction.
import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import {
  grantsAt,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { beforeWrite } from '../common/errors/before-write.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import { resolveMutableAttendanceRecordLeaf } from './attendance-record-authz.helper';

export const CORRECT_CAPABILITY = 'BP-ATTENDANCE-CORRECT-001';
/** The register's approver (rule 8): no attendance-approval capability exists. */
export const DECIDE_CAPABILITY = 'BP-ATTENDANCE-POLICY-001';

export interface CorrectionActor {
  actorId: string;
  tenantId: string;
  sessionId: string | null;
}

/** A person never corrects or decides their own attendance. */
export async function assertNotOwnMark(
  db: Pick<Prisma.TransactionClient, 'students'>,
  actor: CorrectionActor,
  studentId: string,
): Promise<void> {
  const own = await db.students.findFirst({
    where: {
      id: studentId,
      tenant_id: actor.tenantId,
      profile_id: actor.actorId,
    },
    select: { id: true },
  });
  if (own) {
    throw new ForbiddenException('You cannot act on your own attendance');
  }
}

/**
 * The live grant of `capability` at this school, and this session's second
 * factor when a grant takes one or `alwaysFactor` asks for it.
 */
export async function assertGrantNow(
  tx: Prisma.TransactionClient,
  actor: CorrectionActor,
  organizationId: string,
  capability: RoleCapability,
  alwaysFactor: boolean,
): Promise<void> {
  const grants = grantsAt(
    await schoolCapabilityGrants(tx, {
      tenantId: actor.tenantId,
      principalId: actor.actorId,
      capabilities: [capability],
    }),
    organizationId,
  );
  if (grants.length === 0) {
    throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
  }
  if (!alwaysFactor && grants.every((g) => !g.requiresFactor)) return;
  const { elevation } = await loadSessionAssurance(
    tx,
    actor.actorId,
    actor.sessionId,
  );
  if (!elevation) {
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify your second factor for this school duty.',
    );
  }
}

/**
 * The corrector's whole authority over one register, inside the writing (or
 * replaying) transaction, after the school grant lock.
 */
export function assertCorrectorNow(
  tx: Prisma.TransactionClient,
  actor: CorrectionActor,
  organizationId: string,
  recordId: string,
): Promise<void> {
  return beforeWrite(async () => {
    await lockSchoolGrants(tx, actor.tenantId, organizationId);
    await assertGrantNow(tx, actor, organizationId, CORRECT_CAPABILITY, false);
    const school = await resolveMutableAttendanceRecordLeaf(
      tx as unknown as PrismaService,
      recordId,
      actor.tenantId,
      actor.actorId,
    );
    if (school !== organizationId) {
      throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
    }
  });
}
