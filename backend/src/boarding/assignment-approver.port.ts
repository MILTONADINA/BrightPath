import { ForbiddenException } from '@nestjs/common';

/** A2: the shared grant issuer owns the binding; a role is never a nomination. */
export interface AssignmentApproverPort {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
  ): Promise<boolean>;
}

export class RefusingAssignmentApprover implements AssignmentApproverPort {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Nest binding of the port; the default binding refuses. */
export const ASSIGNMENT_APPROVER = Symbol('ASSIGNMENT_APPROVER');

/** Proven no-effect refusal; the canonical filter preserves these safe hints. */
export class AssignmentNamedApproverRequired extends ForbiddenException {
  readonly provenNoEffect = true;

  constructor(family: string) {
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
  family: string,
  actorId: string,
): Promise<void> {
  if (!(await port.isNamedApprover(schoolId, family, actorId))) {
    throw new AssignmentNamedApproverRequired(family);
  }
}

export async function requireAssignmentApprover(
  port: AssignmentApproverPort,
  schoolId: string,
  family: string,
  actorId: string,
  subjectId: string,
): Promise<void> {
  if (actorId === subjectId) {
    throw new ForbiddenException({ code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' });
  }
  await requireNamedAssignmentApprover(port, schoolId, family, actorId);
}
