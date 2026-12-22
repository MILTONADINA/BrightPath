/**
 * The security ports over the school-named approver adapter (feature 30
 * FR-025..FR-028). One fixed grant family per port; a port family with no
 * grant family stays refused, and no answer here is ever inferred from a role.
 */
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import type { SchoolApproverPort } from '../common/security-content/governed-record.helper';
import type { SecurityRoundApprovers } from './security-round-assignment-lifecycle.helper';

/** `security.retention_policy` has no grant family, so it is never admitted. */
export function schoolApproversFrom(
  named: NamedApproverService,
): SchoolApproverPort {
  return {
    isNamedApprover: (schoolId, family, personId, tx) =>
      family === 'security.entry_procedures'
        ? named.isNamedApprover(schoolId, family, personId, tx)
        : Promise.resolve(false),
  };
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
