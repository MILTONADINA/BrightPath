import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { commError } from './comm-lifecycle-errors';

/**
 * features/feature-09 "Audience and quiet-hours policy lifecycles": the people a
 * school has named to publish an audience or sign its quiet-hours policy. This
 * module issues no grant; the default refuses until the school-named approver
 * grant binds this port.
 */
export const COMM_SCHOOL_APPROVERS = Symbol('COMM_SCHOOL_APPROVERS');

export type CommApproverFamily =
  'communication.audience' | 'communication.quiet_hours';

export interface CommSchoolApprovers {
  /** A caller that writes on the answer passes its writing transaction. */
  isNamedApprover(
    schoolId: string,
    family: CommApproverFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

export class DenyAllCommSchoolApprovers implements CommSchoolApprovers {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** The screen answers this with "invite a person and name them as approver". */
export const COMM_APPROVER_REQUIRED = 'COMM_APPROVER_REQUIRED_INVITE_AND_NAME';
export const COMM_SELF_APPROVAL_REFUSED = 'COMM_SELF_APPROVAL_REFUSED';

const logger = new Logger('CommApprover');

/** True only when the source says so; a source failure is a refusal. */
export async function isNamedCommApprover(
  approvers: CommSchoolApprovers,
  schoolId: string,
  family: CommApproverFamily,
  personId: string,
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  try {
    return (
      (await approvers.isNamedApprover(schoolId, family, personId, tx)) === true
    );
  } catch {
    return false;
  }
}

/** For a write: `tx` is the transaction that writes on this answer. */
export async function requireNamedCommApprover(
  approvers: CommSchoolApprovers,
  schoolId: string,
  family: CommApproverFamily,
  personId: string,
  tx: Prisma.TransactionClient | undefined,
): Promise<void> {
  if (await isNamedCommApprover(approvers, schoolId, family, personId, tx))
    return;
  logger.warn(`Denied approval family=${family}`);
  throw new ForbiddenException(commError(COMM_APPROVER_REQUIRED));
}

/** Nobody approves their own draft, named or not. */
export function assertSecondPerson(actorId: string, draftedBy: string): void {
  if (actorId === draftedBy) {
    throw new ForbiddenException(commError(COMM_SELF_APPROVAL_REFUSED));
  }
}
