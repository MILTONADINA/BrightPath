import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { NamedProducerApprovers } from './tvet-producer-governance.helper';

/** Request families with a listed nomination family. Any other keeps refusing. */
const NOMINATION_FAMILIES: ReadonlyMap<string, ApproverFamily> = new Map([
  ['competency_rule_versions', 'tvet.competency_rules'],
  ['competency_outcome_invalidations', 'tvet.evidence_invalidation'],
]);

/** Binds the J160/J162 approver port to the school-named grant (FR-022). */
export function tvetProducerApprovers(
  named: Pick<NamedApproverService, 'isNamedApprover'>,
): NamedProducerApprovers {
  return {
    isNamedApprover: (schoolOrInstitutionId, family, personId) => {
      const listed = NOMINATION_FAMILIES.get(family);
      return listed
        ? named.isNamedApprover(schoolOrInstitutionId, listed, personId)
        : Promise.resolve(false);
    },
  };
}
