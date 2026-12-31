import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** The family a school names programme approvers for (STRUCT-PROG-002), as
 * spelled on the closed list of school-named approver families.
 */
export const ACADEMIC_PROGRAMME_APPROVER_FAMILY = 'institution.programme';

export const ACADEMIC_PROGRAMME_APPROVERS = Symbol(
  'ACADEMIC_PROGRAMME_APPROVERS',
);

export interface AcademicProgrammeApprovers {
  isNamedApprover(
    schoolId: string,
    family: string,
    personId: string,
    /** The publishing transaction, so a withdrawal cannot slip past the write. */
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** Default binding until the school-named approver grant exists: refuses. */
@Injectable()
export class NoAcademicProgrammeApprovers implements AcademicProgrammeApprovers {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
