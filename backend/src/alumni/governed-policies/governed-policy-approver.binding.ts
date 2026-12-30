import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  REFUSED_ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
} from './governed-policy.ports';

/** The families this module may ask for; no other listed family is reachable. */
const ALUMNI_FAMILIES: ReadonlySet<string> = new Set([
  'alumni.quiet_hours',
  'alumni.directory_disclosure',
  'alumni.cost_owner',
]);

/**
 * Binds the approver question to the school-named grant (feature 47 FR-007),
 * and the quiet-hours preparer to the same grant. Admission and acting school
 * belong to other owners and keep refusing. A family not on the closed list is
 * refused here, so it never reaches the adapter as an unknown family.
 */
export function alumniPolicyPorts(
  named: Pick<NamedApproverService, 'isNamedApprover'>,
): AlumniPolicyPorts {
  const isNamedApprover: AlumniPolicyPorts['isNamedApprover'] = (
    schoolOrInstitutionId,
    family,
    personId,
    tx,
  ) =>
    ALUMNI_FAMILIES.has(family) &&
    APPROVER_FAMILIES.some((listed) => listed === family)
      ? named.isNamedApprover(schoolOrInstitutionId, family, personId, tx)
      : Promise.resolve(false);
  return {
    ...REFUSED_ALUMNI_POLICY_PORTS,
    isNamedApprover,
    // PROVISIONAL (J173): quiet hours has no preparer capability in the closed
    // catalogue, so only a school-named quiet-hours approver drafts, and a
    // different one publishes.
    canPreparePolicy: (actor, family) =>
      family === 'alumni.quiet_hours'
        ? isNamedApprover(actor.organizationId, family, actor.userId)
        : Promise.resolve(false),
  };
}
