import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';

/**
 * A feature's approver port over the school-named approver grant. A family the
 * grant's closed list does not hold has no nomination, so it answers no and the
 * feature keeps its own refusal; listing the family is all that admits it.
 */
@Injectable()
export class SchoolNamedApprovers {
  constructor(private readonly named: NamedApproverService) {}

  isNamedApprover(
    schoolId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (!APPROVER_FAMILIES.some((listed) => listed === family))
      return Promise.resolve(false);
    return this.named.isNamedApprover(schoolId, family, personId, tx);
  }
}
