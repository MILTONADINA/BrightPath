import { HttpException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import type { NamedApproverPort } from '../../approver-grants/named-approver.service';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';

export const families = {
  'lms.guardian_access': 'lms_guardian_material',
  'lms.accommodations': 'lms_accommodation',
} as const;
export interface AccessActor {
  tenantId: string;
  schoolId: string;
  userId: string;
  family: keyof typeof families;
  sessionId?: string | null;
  requiresProof?: boolean;
}
export class AccessRefusal extends HttpException {
  readonly provenNoEffect = true;
  constructor(reason: string) {
    super(
      { code: `LMS.ACCESS.${reason}`, message: 'Access decision refused.' },
      reason === 'NAMED_APPROVER_REQUIRED' ? 403 : 409,
    );
  }
}
export function refuse(reason: string): never {
  throw new AccessRefusal(reason);
}

/** The transaction lock precedes every authority, intent and subject read.
 * No claim of rollback on an insert failure or a lost commit response. */
export async function withAccessAuthority<T>(
  tx: Prisma.TransactionClient,
  approvers: NamedApproverPort,
  actor: AccessActor,
  action: (beforeInsert: () => void) => Promise<T>,
): Promise<T> {
  let attempted = false;
  try {
    await lockSchoolGrants(tx, actor.tenantId, actor.schoolId);
    if (
      !Object.hasOwn(families, actor.family) ||
      !(await approvers.isNamedApprover(
        actor.schoolId,
        actor.family,
        actor.userId,
        tx,
      ))
    ) {
      Logger.warn('lms_access_nomination_denied', 'LmsAccess');
      refuse('NAMED_APPROVER_REQUIRED');
    }
    const proof = await loadSessionAssurance(
      tx,
      actor.userId,
      actor.sessionId ?? null,
    );
    if ((proof.hasVerifiedFactor || actor.requiresProof) && !proof.elevation)
      refuse('NAMED_APPROVER_REQUIRED');
    return await action(() => {
      attempted = true;
    });
  } catch (error) {
    if (attempted || error instanceof AccessRefusal) throw error;
    refuse('OPERATION_NOT_AVAILABLE');
  }
}
