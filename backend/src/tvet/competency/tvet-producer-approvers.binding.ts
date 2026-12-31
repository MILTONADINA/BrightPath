import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  PRODUCER_APPROVER_FAMILY,
  type NamedProducerApprovers,
  type ProducerApproverFamily,
} from './tvet-producer-governance.helper';

/** The families this module may ask for; no other listed family is reachable. */
const TVET_FAMILIES: ReadonlySet<ProducerApproverFamily> = new Set(
  Object.values(PRODUCER_APPROVER_FAMILY),
);

/**
 * Binds the J160/J161/J162 and J085 approver port to the school-named grant
 * (FR-022, feature 92 FR-018). A family not yet on the closed list is refused
 * here, so it never reaches the adapter as an unknown family.
 */
export function tvetProducerApprovers(
  named: Pick<NamedApproverService, 'isNamedApprover'>,
): NamedProducerApprovers {
  return {
    isNamedApprover: (schoolOrInstitutionId, family, personId, tx) =>
      TVET_FAMILIES.has(family) &&
      APPROVER_FAMILIES.some((listed) => listed === family)
        ? named.isNamedApprover(schoolOrInstitutionId, family, personId, tx)
        : Promise.resolve(false),
  };
}
