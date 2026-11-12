/**
 * Visible reasons an action is unavailable. Controls are disabled with this
 * text, never hidden (Screen Requirements). These are presentation controls
 * only: the backend re-checks every condition and is the authority.
 */
import type { PlacementEvidenceGap, PlacementOutcomeKind, PlacementRecord } from '@/lib/api/tvet/placement-detail';
import { STATUS_LABEL } from './placementCopy';

const label = (status: string | null) => (status ? STATUS_LABEL[status] ?? status : 'unknown');

function gapReason(gaps: PlacementEvidenceGap[] | null): string | null {
  if (!gaps || gaps.length === 0) return null;
  return `${gaps.length} evidence item${gaps.length === 1 ? ' is' : 's are'} missing or expired. Fix them in the checklist, then choose Check again.`;
}

/** US-92.1/US-92.2: reason approval is unavailable, or null when it may be attempted. */
export function approveBlockReason(p: PlacementRecord, gaps: PlacementEvidenceGap[] | null): string | null {
  if (p.status !== 'pending') return `Only a proposed placement can be approved. This one is ${label(p.status)}.`;
  if (typeof p.placement_version !== 'number' || p.placement_version < 1) {
    return 'The placement version could not be read. Reload before approving.';
  }
  return gapReason(gaps);
}

/** US-92.3: reason start is unavailable, or null when it may be attempted. */
export function startBlockReason(p: PlacementRecord, gaps: PlacementEvidenceGap[] | null): string | null {
  if (p.status === 'pending') return 'The placement must be approved before it can start.';
  if (p.status !== 'approved') return `Only an approved placement can start. This one is ${label(p.status)}.`;
  return gapReason(gaps);
}

/** Mirrors backend ASSESSABLE_STATES (tvet-placement-assessment.helper.ts). */
const ASSESSABLE = ['ongoing', 'suspended', 'terminated'];

/** US-92.5: assessments are recorded only for a started placement. */
export function assessBlockReason(p: PlacementRecord): string | null {
  if (!p.status || !ASSESSABLE.includes(p.status)) {
    return 'Assessments can be recorded only after the placement has started.';
  }
  return null;
}

/** Mirrors backend ALLOWED_FROM (tvet-placement-outcome.helper.ts). */
export const OUTCOME_ALLOWED_FROM: Record<PlacementOutcomeKind, string[]> = {
  completed: ['ongoing'],
  incomplete: ['ongoing', 'suspended'],
  suspended: ['ongoing'],
  terminated: ['ongoing', 'suspended'],
};

export function outcomeKindAllowed(status: string | null, kind: PlacementOutcomeKind): boolean {
  return !!status && OUTCOME_ALLOWED_FROM[kind].includes(status);
}

/**
 * US-92.6: an outcome is a decision on a started (or suspended) placement. No
 * date ever implies an outcome; the end date passing only prompts a decision.
 */
export function outcomeBlockReason(p: PlacementRecord): string | null {
  if (p.status !== 'ongoing' && p.status !== 'suspended') {
    if (p.status && ['completed', 'incomplete', 'terminated'].includes(p.status)) {
      return 'An outcome is already recorded. A change must go through an appeal of the published result.';
    }
    return 'An outcome can be recorded only for a placement that has started.';
  }
  if (typeof p.placement_version !== 'number' || p.placement_version < 1) {
    return 'The placement version could not be read. Reload before deciding.';
  }
  return null;
}

/** Whether the planned end date (a calendar date, YYYY-MM-DD) is before today (YYYY-MM-DD). */
export function endDatePassed(endDate: string | null | undefined, today: string): boolean {
  if (!endDate) return false;
  return endDate.slice(0, 10) < today;
}
