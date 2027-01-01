import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** The approver family a school names a person for (feature 96 FR-013). */
export const SECTION_LINK_APPROVER_FAMILY = 'cohort_section_link';

export const notNamedApprover = () =>
  new ForbiddenException({
    code: 'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED',
    message: 'The school has not named you to approve this link',
  });

/**
 * Port for the school-named approver grant, bound by the enrolment module to the
 * shared approver check; a writer passes its own transaction.
 */
export abstract class SectionLinkApprovers {
  abstract isNamedApprover(
    schoolId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** Names nobody: what a caller without the shared approver check gets. */
@Injectable()
export class RefusingSectionLinkApprovers extends SectionLinkApprovers {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
