/**
 * The security ports over the school-named approver adapter (feature 30
 * FR-025..FR-028). One fixed grant family per port; a port family with no
 * grant family stays refused, and no answer here is ever inferred from a role.
 */
import type { Prisma } from '@prisma/client';
import {
  APPROVER_FAMILIES,
  type ApproverFamily,
} from '../approver-grants/approver-families';
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import type { SchoolApproverPort } from '../common/security-content/governed-record.helper';
import type { SecurityRoundApprovers } from './security-round-assignment-lifecycle.helper';

/** Whether the closed list names this family; the adapter throws otherwise. */
export const isListedFamily = (family: string): family is ApproverFamily =>
  APPROVER_FAMILIES.some((known) => known === family);

/** A family that is not on the closed list is never asked for: it is refused. */
export function schoolAdapterPort(named: NamedApproverService) {
  return {
    isNamedApprover: (
      schoolId: string,
      family: string,
      personId: string,
      tx?: Prisma.TransactionClient,
    ): Promise<boolean> =>
      isListedFamily(family)
        ? named.isNamedApprover(schoolId, family, personId, tx)
        : Promise.resolve(false),
  };
}

export function schoolApproversFrom(
  named: NamedApproverService,
): SchoolApproverPort {
  return schoolAdapterPort(named);
}

export function roundApproversFrom(
  named: NamedApproverService,
): SecurityRoundApprovers {
  return {
    isNamedApprover: (schoolId, family, personId, tx) =>
      named.isNamedApprover(schoolId, family, personId, tx),
    // Only chooses which refusal is worded; it never admits anyone.
    hasNamedApprover: async (schoolId, family, personId, tx) =>
      !personId ||
      (await named.decision(schoolId, family, personId, tx)) !==
        'APPROVER_NOT_NAMED_YET',
  };
}
