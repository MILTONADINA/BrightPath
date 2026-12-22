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
  if (!(await port.isNamedApprover(schoolId, family, actorId))) {
    throw new ForbiddenException({
      code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
      unavailable: true,
      next_action: 'INVITE_AND_NAME_APPROVER',
    });
  }
}
