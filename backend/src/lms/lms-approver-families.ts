import type { ApproverFamily } from '../approver-grants/approver-families';

/** Translate closed domain vocabularies to the issuer's canonical families.
 * Never grant a neighbouring family's authority or derive it from a role.
 */
export const LMS_APPROVER_FAMILIES = {
  lms_external_resource_registry: 'lms.external_resources',
  lms_transfer_limits: 'lms.transfer_limits',
  lms_guardian_material: 'lms.guardian_access',
  lms_accommodation: 'lms.accommodations',
  discussion: 'lms.discussion_policy',
  completion: 'lms.completion_evidence',
  measurement: 'lms.measurement_evidence',
  media: 'lms.media_representations',
} as const satisfies Record<string, ApproverFamily>;
