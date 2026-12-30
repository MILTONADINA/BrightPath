import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isUUID } from 'class-validator';
import {
  assertLifecycleId,
  invalidLifecycleCommand,
  lifecycleScope,
  lifecycleUnavailable,
  requireSomeoneNamed,
  validAuthorityReference,
  type NamedApproverDirectory,
} from './security-governed-lifecycle.helper';
import {
  principalInSchool,
  type SecurityActor,
} from './security-operations.helper';

export const SECURITY_ROUND_APPROVERS = 'SECURITY_ROUND_APPROVERS';
/** The grant family a school names round-assignment approvers under. */
const ROUND_FAMILY = 'security.round_assignments';
export interface SecurityRoundApprovers extends NamedApproverDirectory {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: typeof ROUND_FAMILY,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  hasNamedApprover?(
    schoolOrInstitutionId: string,
    family: typeof ROUND_FAMILY,
    personId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}
export interface RoundAssignmentIssue {
  id: string;
  roundId: string;
  officerId: string;
  windowStart: string;
  windowEnd: string;
  requiredCheckpoints: string[];
  completionRule: {
    requireLocationFix: boolean;
    requireCaptureInWindow: boolean;
    allowLate: boolean;
  };
  reasonReference: string;
  evidenceReference: string;
}
export interface RoundAssignmentRevocation {
  id: string;
  assignmentId: string;
  reasonReference: string;
  evidenceReference: string;
}

export function validateAssignmentIssue(command: RoundAssignmentIssue): void {
  assertLifecycleId(command.id);
  if (
    !isUUID(command.roundId) ||
    !isUUID(command.officerId) ||
    !Number.isFinite(Date.parse(command.windowStart)) ||
    !(Date.parse(command.windowEnd) > Date.parse(command.windowStart)) ||
    !Array.isArray(command.requiredCheckpoints) ||
    command.requiredCheckpoints.length < 1 ||
    command.requiredCheckpoints.length > 30 ||
    command.requiredCheckpoints.some(
      (c) =>
        typeof c !== 'string' || !c.trim() || c !== c.trim() || c.length > 120,
    ) ||
    new Set(command.requiredCheckpoints).size !==
      command.requiredCheckpoints.length ||
    !command.completionRule ||
    !['requireLocationFix', 'requireCaptureInWindow', 'allowLate'].every(
      (k) => typeof Reflect.get(command.completionRule, k) === 'boolean',
    ) ||
    !validAuthorityReference(command.reasonReference) ||
    !validAuthorityReference(command.evidenceReference)
  )
    invalidLifecycleCommand();
}

export async function requireRoundApprover(
  source: SecurityRoundApprovers | undefined,
  tx: Prisma.TransactionClient,
  actor: SecurityActor,
  officerId: string,
): Promise<void> {
  if (!source) lifecycleUnavailable('SECURITY_ROUND_APPROVER_NOT_AVAILABLE');
  await requireRoundSomeoneNamed(source, actor, tx);
  if (
    actor.userId === officerId ||
    !(await principalInSchool(tx, actor, actor.userId)) ||
    !(await principalInSchool(tx, actor, officerId)) ||
    !(await source.isNamedApprover(
      actor.schoolId,
      ROUND_FAMILY,
      actor.userId,
      tx,
    ))
  ) {
    new Logger('SecurityRoundAssignment').warn('Round appointment denied');
    throw new ForbiddenException({ code: 'SECURITY_ROUND_APPROVER_REQUIRED' });
  }
}

const requireRoundSomeoneNamed = (
  source: SecurityRoundApprovers,
  actor: SecurityActor,
  tx?: Prisma.TransactionClient,
) =>
  requireSomeoneNamed(
    source,
    actor.schoolId,
    ROUND_FAMILY,
    'SECURITY_ROUND_APPROVER_NOT_NAMED',
    actor.userId,
    tx,
  );

/** Reading assignments needs the same named approver, with no subject officer. */
export async function requireRoundReader(
  source: SecurityRoundApprovers | undefined,
  prisma: Pick<Prisma.TransactionClient, 'profiles'>,
  actor: SecurityActor,
): Promise<void> {
  if (!source) lifecycleUnavailable('SECURITY_ROUND_APPROVER_NOT_AVAILABLE');
  await requireRoundSomeoneNamed(source, actor);
  if (
    !(await principalInSchool(prisma, actor, actor.userId)) ||
    !(await source.isNamedApprover(actor.schoolId, ROUND_FAMILY, actor.userId))
  ) {
    new Logger('SecurityRoundAssignment').warn('Round appointment denied');
    throw new ForbiddenException({ code: 'SECURITY_ROUND_APPROVER_REQUIRED' });
  }
}

/** Re-check at sync, including retries captured before the revocation. Never
 * reinterpret old observations or accept a cached assignment as authority.
 * Same refusal pattern as sync-authorization-lease.helper.ts:135.
 */
export async function requireUnrevokedRoundAssignment(
  tx: Pick<Prisma.TransactionClient, 'security_round_assignment_revocations'>,
  actor: SecurityActor,
  assignmentId: string,
): Promise<void> {
  const revoked = await tx.security_round_assignment_revocations.findFirst({
    where: { ...lifecycleScope(actor), assignment_id: assignmentId },
    select: { id: true },
  });
  if (revoked)
    throw new DomainException(
      ErrorCode.SYNC_PRELOAD_SCOPE_REVOKED,
      'Round authority was revoked; discard the cached assignment and preload again',
    );
}
