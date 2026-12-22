import { ForbiddenException, Logger } from '@nestjs/common';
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
  isNamedApprover(
    schoolId: string,
    family: CommApproverFamily,
    personId: string,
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
): Promise<boolean> {
  try {
    return (
      (await approvers.isNamedApprover(schoolId, family, personId)) === true
    );
  } catch {
    return false;
  }
}

export async function requireNamedCommApprover(
  approvers: CommSchoolApprovers,
  schoolId: string,
  family: CommApproverFamily,
  personId: string,
): Promise<void> {
  if (await isNamedCommApprover(approvers, schoolId, family, personId)) return;
  logger.warn(`Denied approval family=${family}`);
  throw new ForbiddenException(commError(COMM_APPROVER_REQUIRED));
}

/** Nobody approves their own draft, named or not. */
export function assertSecondPerson(actorId: string, draftedBy: string): void {
  if (actorId === draftedBy) {
    throw new ForbiddenException(commError(COMM_SELF_APPROVAL_REFUSED));
  }
}
