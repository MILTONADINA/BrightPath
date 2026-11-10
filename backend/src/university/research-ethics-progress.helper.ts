/**
 * BPB-RESEARCH-SUPERVISION FR-007 / FR-008 / US-77.4 - ethics scope gate and progress.
 *
 * The EthicsSafetyApproval shape (state and instant of suspension or revocation)
 * is the input of the ethics model. The collection gate itself was removed: no
 * spec'd API operation writes research data (see the PR body spec gap).
 *
 * Progress check-ins follow a programme-approved frequency rule with NO default
 * (no quarterly fallback). A missing rule refuses with RULE_NOT_CONFIGURED. A
 * progress record discloses only to the minimum audience the rule names.
 *
 * Spec: features/feature-77-research-supervision.md FR-007, FR-008, US-77.4 and
 * Edge Cases (ethics suspended while a student is offline in the field).
 */

export const ETHICS_SUBJECT_CLASSES = [
  'people',
  'animals',
  'sensitive_data',
  'hazardous_work',
  'external_site',
] as const;
export type EthicsSubjectClass = (typeof ETHICS_SUBJECT_CLASSES)[number];

export interface EthicsSafetyApproval {
  readonly approvalId: string;
  readonly projectId: string;
  readonly scope: readonly EthicsSubjectClass[];
  readonly siteIds: readonly string[];
  readonly validFrom: number;
  readonly validTo: number | null;
  readonly state: 'active' | 'suspended' | 'revoked';
  /** Instant the suspension or revocation took effect; null while active. */
  readonly stateChangedAt: number | null;
}

export interface ProgressRule {
  readonly version: string;
  /** Interval in days set by the programme; null means not configured (no default). */
  readonly frequencyDays: number | null;
  readonly minimumAudience: readonly ('student_self' | 'supervisor_assigned')[];
}

export type ProgressVerdict =
  | {
      readonly ok: true;
      readonly dueAt: number;
      readonly audience: readonly string[];
    }
  | { readonly ok: false; readonly code: 'RULE_NOT_CONFIGURED' };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Next due instant for a check-in under the programme's own frequency. */
export function evaluateProgressCheckIn(
  rule: ProgressRule | null,
  lastCheckInAt: number | null,
  now: number,
): ProgressVerdict {
  if (
    rule === null ||
    rule.frequencyDays === null ||
    !Number.isInteger(rule.frequencyDays) ||
    rule.frequencyDays < 1
  ) {
    return { ok: false, code: 'RULE_NOT_CONFIGURED' };
  }
  const base = lastCheckInAt ?? now;
  return {
    ok: true,
    dueAt: base + rule.frequencyDays * DAY_MS,
    audience: [...rule.minimumAudience],
  };
}
