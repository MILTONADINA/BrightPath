import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** The three kinds decided here, as their routes and history name them. */
export type AssignmentFamily =
  | 'boarding.welfare.assignments'
  | 'boarding.placement.assignments'
  | 'employment.assignments';

/** The name each kind has on the school's closed approver list. */
const LISTED_FAMILY = {
  'boarding.welfare.assignments': 'boarding.welfare_assignments',
  'boarding.placement.assignments': 'boarding.placement_assignments',
  'employment.assignments': 'employment.assignments',
} as const satisfies Record<AssignmentFamily, string>;
export type AssignmentApproverFamily = (typeof LISTED_FAMILY)[AssignmentFamily];

/** A2: the shared grant issuer owns the binding; a role is never a nomination.
 * A writer passes its transaction (feature-30 FR-026); only a read omits it.
 */
export interface AssignmentApproverPort {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: AssignmentApproverFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

export class RefusingAssignmentApprover implements AssignmentApproverPort {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Nest binding of the port. */
export const ASSIGNMENT_APPROVER = Symbol('ASSIGNMENT_APPROVER');

/** Proven no-effect refusal; the canonical filter preserves these safe hints. */
export class AssignmentNamedApproverRequired extends ForbiddenException {
  readonly provenNoEffect = true;

  constructor(family: AssignmentApproverFamily) {
    super({
      code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
      message: 'Invite and name an approver for this assignment family.',
      unavailable: true,
      next_action: 'INVITE_AND_NAME_APPROVER',
      details: { family, next_action: 'INVITE_AND_NAME_APPROVER' },
    });
  }
}

export async function requireNamedAssignmentApprover(
  port: AssignmentApproverPort,
  schoolId: string,
  family: AssignmentFamily,
  actorId: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const listed = LISTED_FAMILY[family];
  if (!(await port.isNamedApprover(schoolId, listed, actorId, tx))) {
    throw new AssignmentNamedApproverRequired(listed);
  }
}

export async function requireAssignmentApprover(
  port: AssignmentApproverPort,
  schoolId: string,
  family: AssignmentFamily,
  actorId: string,
  subjectId: string,
  tx: Prisma.TransactionClient,
): Promise<void> {
  // A uuid has one value and several spellings; the database ignores case.
  if (actorId.toLowerCase() === subjectId.toLowerCase()) {
    throw new ForbiddenException({ code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' });
  }
  await requireNamedAssignmentApprover(port, schoolId, family, actorId, tx);
}
