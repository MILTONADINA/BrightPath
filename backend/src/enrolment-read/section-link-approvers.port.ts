import { Injectable } from '@nestjs/common';

/** The approver family a school names a person for (feature 96 FR-013). */
export const SECTION_LINK_APPROVER_FAMILY = 'cohort_section_link';

/**
 * Port for the school-named approver grant. The shared approver-grant builder
 * owns the real issuer and binding; until it is bound nobody is named.
 */
export abstract class SectionLinkApprovers {
  abstract isNamedApprover(
    schoolId: string,
    family: string,
    personId: string,
  ): Promise<boolean>;
}

/** Default binding: refuses every publication. */
@Injectable()
export class RefusingSectionLinkApprovers extends SectionLinkApprovers {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
