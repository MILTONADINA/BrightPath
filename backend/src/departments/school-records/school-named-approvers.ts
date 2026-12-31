import { Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { LearnerRecordFamily } from '../../students/learner-records/learner-record.types';
import type { SchoolRecordFamily } from './school-record.types';

/**
 * A feature's approver port over the school-named approver grant. A family the
 * grant's closed list does not hold has no nomination, so it answers no and the
 * feature keeps its own refusal; listing the family is all that admits it.
 */
@Injectable()
export class SchoolNamedApprovers {
  constructor(
    private readonly named: NamedApproverService,
    @Optional() private readonly acting?: ActingSchoolCapabilities,
  ) {}

  // The families are a closed union, so the census of asked families
  // (approver-grants, FR-029) can read each one from the type.
  async isNamedApprover(
    schoolId: string,
    family: SchoolRecordFamily | LearnerRecordFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    // Widened to string: a family may not be on the list yet, which is the question.
    const listed: readonly string[] = APPROVER_FAMILIES;
    if (!listed.includes(family)) return false;
    // FR-018, SR-009: a known acting school bounds where a nomination is used.
    const school = await this.acting?.requestSchoolId();
    if (school && school !== schoolId) return false;
    return this.named.isNamedApprover(schoolId, family, personId, tx);
  }
}
