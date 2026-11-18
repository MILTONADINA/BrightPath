/** Plain-language labels for the placement detail screen (English only in FIRST_SCHOOL_PORTAL_V1). */
import type {
  PlacementEvidenceClass,
  PlacementEvidenceGap,
  PlacementOutcomeKind,
  PlacementResultProjectionState,
  PlacementSubjectKind,
} from '@/lib/api/tvet/placement-detail';

export const EVIDENCE_CLASS_LABEL: Record<PlacementEvidenceClass, string> = {
  lawful_work_status: 'Lawful work status',
  safeguarding: 'Safeguarding',
  health_and_safety: 'Health and safety',
  insurance: 'Insurance',
  accessibility: 'Accessibility',
  effective_supervision: 'Effective supervision',
  data_ip_confidentiality: 'Data, IP and confidentiality',
  complaints_and_emergency_contacts: 'Complaints and emergency contacts',
  conflict_exploitation_controls: 'Conflict and exploitation controls',
};

export const SUBJECT_LABEL: Record<PlacementSubjectKind, string> = { site: 'Site', plan: 'Plan' };

/** Checklist status. `Expiring` is defined by the spec but the backend has no expiry window yet (OQ-92-PD-3). */
export type ChecklistStatus = 'Current' | 'Expiring' | 'Missing' | 'Expired' | 'Not checked';

export function gapStatus(gap: PlacementEvidenceGap): ChecklistStatus {
  if (gap.reason === 'expired') return 'Expired';
  return 'Missing';
}

export function gapFixAction(gap: PlacementEvidenceGap): string {
  const what = EVIDENCE_CLASS_LABEL[gap.evidence_class].toLowerCase();
  const subject = gap.subject_kind === 'site' ? 'the site' : 'the plan';
  switch (gap.reason) {
    case 'no_site_linked':
      return 'Link an approved industry site to this placement, then add its evidence.';
    case 'expired':
      return `The ${what} evidence for ${subject} has expired. Add a current record to continue.`;
    case 'not_yet_valid':
      return `The ${what} evidence for ${subject} is not valid yet. Add a record that is valid today.`;
    default:
      return `Add current ${what} evidence for ${subject}.`;
  }
}

export function gapDetail(gap: PlacementEvidenceGap): string | null {
  if (gap.reason === 'not_yet_valid') return 'Not valid yet';
  if (gap.reason === 'no_site_linked') return 'No site linked';
  return null;
}

/** The evidence record names an owner; the backend records no separate issuer (OQ-92-PD-3). */
export function gapOwner(gap: PlacementEvidenceGap): string {
  if (gap.owner_role) return gap.owner_role;
  if (gap.owner_user_id) return 'Named person on the record';
  return 'Not named';
}

export const OUTCOME_LABEL: Record<PlacementOutcomeKind, string> = {
  completed: 'Completed',
  incomplete: 'Incomplete',
  suspended: 'Suspended',
  terminated: 'Terminated',
};

export const PROJECTION_LABEL: Record<PlacementResultProjectionState, string> = {
  none: 'No outcome recorded',
  outcome_unpublished: 'Outcome recorded, not published',
  appeal_pending: 'Appeal pending',
  published: 'Published',
};

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Proposed',
  approved: 'Approved',
  ongoing: 'Started',
  completed: 'Completed',
  incomplete: 'Incomplete',
  suspended: 'Suspended',
  terminated: 'Terminated',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

export const END_DATE_PASSED_COPY =
  'The planned end date passed. Decide the outcome with a reason; nothing is completed automatically.';
