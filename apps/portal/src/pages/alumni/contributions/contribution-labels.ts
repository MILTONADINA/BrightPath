// Microcopy and pure presentation rules for alumni contribution families
// (feature 44, spec "UX Content, Design System & Accessibility"). English
// only in release 1; strings kept here so they can be externalised later.

import type {
  ContributionFamily,
  ContributionInstant,
  ContributionInstantField,
  ContributionItem,
} from '@/lib/api/alumni-contributions';
import type { ContributionFailure } from '@/lib/api/alumni-contribution-errors';

export type ContributionTab = 'money' | 'goods' | 'service';

export const CONTRIBUTION_TABS: ReadonlyArray<{ id: ContributionTab; label: string; family: ContributionFamily }> = [
  { id: 'money', label: 'Money', family: 'finance' },
  { id: 'goods', label: 'Goods', family: 'in_kind' },
  { id: 'service', label: 'Service', family: 'engagement' },
];

/**
 * Each family's OWN state vocabulary (backend alumni-contribution-model-rules
 * LIFECYCLE_STATES). There is deliberately no shared "Completed" label.
 */
export const STATE_LABELS: Record<string, Record<string, string>> = {
  finance: {
    OFFERED: 'Offered',
    RECEIVED_SETTLED: 'Settled',
    ALLOCATED: 'Allocated',
    LEGACY_UNVERIFIED: 'Unverified (no settlement)',
  },
  LEGACY_UNVERIFIED: { LEGACY_UNVERIFIED: 'Unverified (no settlement)' },
  in_kind: {
    OFFERED: 'Offered',
    ACCEPTED: 'Accepted',
    CUSTODY_CONFIRMED: 'Received into custody',
    CORRECTED: 'Corrected',
  },
  engagement: {
    OFFERED: 'Offered',
    SCHEDULED: 'Scheduled',
    COMPLETED_EVIDENCED: 'Completed (evidence attached)',
  },
};

export function stateLabel(family: string, state: string): string {
  return STATE_LABELS[family]?.[state] ?? `Unrecognised state (${state})`;
}

export const INSTANT_LABELS: Record<ContributionInstantField, string> = {
  offer_at: 'Offer time',
  receipt_at: 'Receipt time',
  acceptance_at: 'Acceptance time',
  allocation_at: 'Allocation time',
  service_completed_at: 'Service completion time',
};

/** Never falls back to another instant or the row creation time (FR-007). */
export function formatInstant(instant: ContributionInstant | null): { value: string; detail: string | null } {
  if (!instant) return { value: 'Not recorded', detail: null };
  return {
    value: instant.local.replace('T', ' '),
    detail: `${instant.timezone_calendar_version} · source: ${instant.source}`,
  };
}

export function isLegacyUnverified(item: Pick<ContributionItem, 'family' | 'state'>): boolean {
  return item.family === 'LEGACY_UNVERIFIED' || item.state === 'LEGACY_UNVERIFIED';
}

export const EMPTY_CAUSES: Record<ContributionTab, string> = {
  money:
    'No money contribution is linked to a finance settlement yet. Money counts only after Finance records the settlement and it is linked here.',
  goods: 'No goods have been offered by alumni in your schools yet.',
  service: 'No service (mentorship or guest service) has been offered by alumni in your schools yet.',
};

export const LEGACY_EMPTY_CAUSE = 'There are no unverified legacy money claims.';

export const LEGACY_ROW_COPY = 'Unverified (no settlement). Link a settlement to count this.';

export const CONNECTION_NEEDED =
  'Connection needed. Nothing was saved or queued on this device; try again when you are online.';

/** Codes registered by the backend alumni contribution helpers. */
const CODE_MESSAGES: Record<string, string> = {
  contribution_family_invalid: 'This record points to two kinds of contribution. Keep one and try again.',
  relationship_stale:
    "The alumnus's relationship has changed or was withdrawn. Re-verify the relationship, then try again. Nothing was saved.",
  school_calendar_unconfigured:
    "This school has no configured timezone and calendar, so the event time cannot be recorded. Nothing was saved.",
  valuation_policy_required:
    'No approved valuation policy is configured for this school, so goods cannot be accepted.',
  acceptance_conflict_of_interest: 'You cannot accept an offer from an alumnus linked to your own account.',
  conflict_check_unavailable:
    'The conflict-of-interest check is unavailable, so acceptance cannot go ahead. Nothing was saved.',
  contribution_state_conflict: 'This record changed state after you opened it.',
  contribution_version_conflict: 'Someone else updated this record after you opened it.',
  intent_replay_mismatch:
    'This request was already used with different details. Close the dialog and start again.',
  finance_reference_unreconciled:
    'The settlement, or a reference you cited, was not found in the finance ledger. The claim stays unverified.',
  contribution_currency_incompatible:
    'A reference you cited is in a different currency from the settlement. The claim stays unverified.',
  finance_reference_already_linked: 'This settlement is already linked to a contribution.',
};

const KIND_MESSAGES: Record<ContributionFailure['kind'], string> = {
  offline: CONNECTION_NEEDED,
  indeterminate:
    'The server did not confirm whether this was saved. Check its status before doing anything else.',
  conflict: 'Someone else updated this record after you opened it.',
  refused: 'The server refused this request. Nothing was saved.',
  denied: 'You do not have permission for this action.',
  not_found: 'This record is not available in your schools.',
  invalid: 'Some details are not valid. Check the fields and try again.',
  unavailable: 'This action is not available right now. Nothing was saved.',
};

export function failureMessage(failure: ContributionFailure): string {
  if (failure.code && CODE_MESSAGES[failure.code]) return CODE_MESSAGES[failure.code];
  return KIND_MESSAGES[failure.kind];
}

/** Short opaque reference for display (never a protected identifier). */
export function shortRef(id: string | null | undefined): string {
  if (!id) return '—';
  return id.slice(0, 8).toUpperCase();
}
