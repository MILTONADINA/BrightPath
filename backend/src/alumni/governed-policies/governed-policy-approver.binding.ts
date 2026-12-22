import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  REFUSED_ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
  type PolicyFamily,
} from './governed-policy.ports';

/** Policy families with a listed nomination family. Any other keeps refusing. */
const NOMINATION_FAMILIES: ReadonlyMap<PolicyFamily, ApproverFamily> = new Map([
  ['alumni.quiet_hours', 'alumni.quiet_hours'],
]);

/**
 * Binds only the approver question to the school-named grant (feature 47
 * FR-007). Admission, preparer capability and acting school belong to other
 * owners and keep refusing.
 */
export function alumniPolicyPorts(
  named: Pick<NamedApproverService, 'isNamedApprover'>,
): AlumniPolicyPorts {
  return {
    ...REFUSED_ALUMNI_POLICY_PORTS,
    isNamedApprover: (schoolOrInstitutionId, family, personId) => {
      const listed = NOMINATION_FAMILIES.get(family);
      return listed
        ? named.isNamedApprover(schoolOrInstitutionId, listed, personId)
        : Promise.resolve(false);
    },
  };
}
