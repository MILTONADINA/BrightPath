import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** The name on the closed list of school-named approver families. */
export const SUBJECT_CATALOGUE_APPROVER_FAMILY = 'academic.subject_catalogue';

export const SUBJECT_CATALOGUE_APPROVERS = Symbol(
  'SUBJECT_CATALOGUE_APPROVERS',
);

/** Did this school name this person to publish records of this family? */
export interface SubjectCatalogueApprovers {
  isNamedApprover(
    schoolId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** Refusing default, for a composition with no grant source: nobody is named. */
@Injectable()
export class NoSubjectCatalogueApprovers implements SubjectCatalogueApprovers {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
