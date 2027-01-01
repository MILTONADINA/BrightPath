/** Words and request shapes of the three duty-assignment screens. */
import { classifyCustodyError, codeIs, custodyErrorCode } from '@/components/boarding/custody/custody-request';
import type { AssignmentArea, AssignmentRow } from '@/lib/api/duty-assignments';

export const AREAS: Record<AssignmentArea, { title: string; intro: string }> = {
  welfare: {
    title: 'Boarding welfare assignments',
    intro: 'Who may read or record boarding welfare in a dormitory. No welfare record is shown here.',
  },
  placement: {
    title: 'Boarding placement assignments',
    intro: 'Who may place learners or record occupancy in a dormitory.',
  },
  staff: {
    title: 'Staff assignments',
    intro: 'Which department, class or subject an employment is assigned to.',
  },
};

export const CAPABILITY_LABELS: Record<string, string> = {
  WELFARE_READ: 'Read welfare',
  WELFARE_WRITE: 'Record welfare',
  BOARDING_PLACE: 'Place learners',
  BOARDING_OCCUPANCY: 'Record occupancy',
};

export const CAPABILITIES: Record<'welfare' | 'placement', string[]> = {
  welfare: ['WELFARE_READ', 'WELFARE_WRITE'],
  placement: ['BOARDING_PLACE', 'BOARDING_OCCUPANCY'],
};

export interface Draft {
  action: 'ISSUE' | 'CORRECT' | 'REVOKE';
  prior: AssignmentRow | null;
  dormitoryId: string;
  staffId: string;
  capability: string;
  employmentId: string;
  kind: string;
  targetId: string;
  from: string;
  to: string;
  reason: string;
  evidenceRef: string;
  provenance: string;
}

export const EMPTY_DRAFT: Draft = {
  action: 'ISSUE',
  prior: null,
  dormitoryId: '',
  staffId: '',
  capability: '',
  employmentId: '',
  kind: 'department',
  targetId: '',
  from: '',
  to: '',
  reason: '',
  evidenceRef: '',
  provenance: '',
};

/** A correction or an end keeps the subject of the decision it replaces. */
export function draftFrom(row: AssignmentRow, action: 'CORRECT' | 'REVOKE'): Draft {
  return {
    ...EMPTY_DRAFT,
    action,
    prior: row,
    dormitoryId: row.dormitory_id ?? '',
    staffId: row.staff_user_id ?? '',
    capability: row.capability ?? '',
    employmentId: row.employment_id ?? '',
    kind: row.kind ?? 'department',
    targetId: row.target_id ?? '',
  };
}

/** The request body without the intent id, or null while something is missing. */
export function decisionBody(area: AssignmentArea, d: Draft): Record<string, unknown> | null {
  const subject =
    area === 'staff'
      ? d.employmentId && d.targetId
        ? { employment_id: d.employmentId, kind: d.kind, target_id: d.targetId }
        : null
      : d.dormitoryId && d.staffId && d.capability
        ? { dormitory_id: d.dormitoryId, staff_user_id: d.staffId, capability: d.capability }
        : null;
  const reason = d.reason.trim();
  const evidence_ref = d.evidenceRef.trim();
  const evidence_provenance = d.provenance.trim();
  if (!subject || !d.from || !reason || !evidence_ref || !evidence_provenance) return null;
  return {
    ...subject,
    action: d.action,
    ...(d.prior ? { prior_id: d.prior.id } : {}),
    effective_from: d.from,
    ...(d.to && d.action !== 'REVOKE' ? { effective_to: d.to } : {}),
    reason,
    evidence_ref,
    evidence_provenance,
  };
}

/** Plain words for a refusal; never an internal code. */
export function refusalText(error: unknown): string {
  const code = custodyErrorCode(error);
  if (codeIs(code, 'ASSIGNMENT_NAMED_APPROVER_REQUIRED') || code === 'APPROVER.NOMINATION.REQUIRED') {
    return 'Only a person your school named for this kind of decision can do this.';
  }
  if (codeIs(code, 'ASSIGNMENT_SELF_APPROVAL_REFUSED')) {
    return 'You cannot decide your own assignment. Ask another named approver.';
  }
  if (codeIs(code, 'ASSIGNMENT_VERSION_CONFLICT')) {
    return 'This assignment changed since you opened it. Review the history and try again.';
  }
  const { kind } = classifyCustodyError(error);
  if (kind === 'unavailable') return "This is not available in your school's release.";
  if (kind === 'denied') return 'You do not have access to this information.';
  if (kind === 'not_confirmed') {
    return 'We did not get a confirmation. It may or may not have been saved. Try again: the same attempt is reused.';
  }
  return 'This could not be saved. Check the details and try again.';
}
