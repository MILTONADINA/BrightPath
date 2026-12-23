import { Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  APPROVER_FAMILIES,
  type ApproverFamily,
} from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  AttendanceNamedApprovers,
  type AttendanceApproverFamily,
} from './tertiary-attendance-policy.helper';

// Takes any string: no attendance family is on the closed list yet, and this
// must go on compiling when the list gains them.
function isListed(family: string): family is ApproverFamily {
  return APPROVER_FAMILIES.some((known) => known === family);
}

/**
 * The attendance approver ports over the school-named grant. Without the grant
 * adapter, or for a family that is not on its closed list, nobody is named.
 */
@Injectable()
export class SchoolNamedAttendanceApprovers extends AttendanceNamedApprovers {
  constructor(@Optional() private readonly named?: NamedApproverService) {
    super();
  }

  isNamedApprover(
    schoolOrInstitutionId: string,
    family: AttendanceApproverFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (!this.named || !isListed(family))
      return Promise.resolve(false);
    return this.named.isNamedApprover(
      schoolOrInstitutionId,
      family,
      personId,
      tx,
    );
  }
}
