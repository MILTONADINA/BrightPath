/**
 * Pure presentation logic for the supervisor logbook view (feature-92 US-92.4,
 * US-92.7). No time input is used anywhere: an elapsed period never changes a
 * claim, a dispute or an outage state; only server-recorded facts do.
 */

import type {
  LogbookClaimState,
  LogbookHistoryRow,
  PlacementCase,
  PlacementCaseKind,
  PlacementCaseRoute,
  SupervisorLogEntry,
} from './logbook-wire-types';

export type ChipColor = 'default' | 'info' | 'success' | 'warning' | 'error';

export interface ClaimDisplay {
  label: string;
  color: ChipColor;
  /** True while the entry is a claim and not verified completion. */
  unverified: boolean;
}

const CLAIM_TEXT: Record<LogbookClaimState, ClaimDisplay> = {
  claimed: { label: 'Claimed (unverified)', color: 'default', unverified: true },
  attested_by_learner: {
    label: 'Attested by learner (unverified)',
    color: 'info',
    unverified: true,
  },
  attested_by_supervisor: { label: 'Attested by supervisor', color: 'success', unverified: false },
  disputed: { label: 'Disputed', color: 'error', unverified: true },
  superseded: { label: 'Superseded', color: 'default', unverified: true },
};

/**
 * Claim chip text. The server claim state says whether any supervisor
 * attestation exists; the supervisor view says whether one COUNTS (exact
 * version, authority in force at signing). Only a counted one is shown as
 * attested (US-92.7).
 */
export function claimDisplay(
  state: LogbookClaimState | undefined,
  entry: Pick<SupervisorLogEntry, 'counted_supervisor_attestations' | 'verification'> | null,
): ClaimDisplay {
  if (!state) return { label: 'Claim state unavailable', color: 'default', unverified: true };
  if (state === 'attested_by_supervisor' && entry && entry.counted_supervisor_attestations < 1) {
    return {
      label: 'Supervisor attestation not counted (authority not in force)',
      color: 'warning',
      unverified: true,
    };
  }
  return CLAIM_TEXT[state];
}

export const isPendingState = (state: LogbookClaimState | undefined) =>
  state === 'claimed' || state === 'attested_by_learner';

/** Open (not closed) cases of one kind. */
export const activeCases = (cases: PlacementCase[] | undefined, kind: PlacementCaseKind) =>
  (cases ?? []).filter((c) => c.kind === kind && c.state !== 'closed');

/** An employer-outage case keeps pending claims pending; it never verifies them. */
export const employerOutageActive = (cases: PlacementCase[] | undefined) =>
  activeCases(cases, 'employer_outage').length > 0;

/** Unsafe activity or a suspended site stops attestation and routes to recovery. */
export const unsafeActivityActive = (cases: PlacementCase[] | undefined) =>
  activeCases(cases, 'unsafe_placement').length > 0;

/**
 * The placement status under which no attestation is offered: opening an
 * unsafe_placement case moves `ongoing` to `suspended` (tvet-placement-case).
 * The backend still decides every attempt; this only hides nothing and
 * explains why the action is disabled.
 */
export const placementStopped = (status: string | undefined) => status === 'suspended';

/**
 * Prior versions of `currentId`, newest first, following `supersedes_id`.
 * Bounded by the row count so a malformed cycle cannot loop.
 */
export function correctionChain(
  rows: LogbookHistoryRow[] | undefined,
  currentId: string,
): LogbookHistoryRow[] {
  if (!rows?.length) return [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const chain: LogbookHistoryRow[] = [];
  const seen = new Set<string>([currentId]);
  let next = byId.get(currentId)?.supersedes_id ?? null;
  while (next && !seen.has(next) && chain.length < rows.length) {
    const prior = byId.get(next);
    if (!prior) break;
    chain.push(prior);
    seen.add(next);
    next = prior.supersedes_id ?? null;
  }
  return chain;
}

export const CASE_KIND_TEXT: Record<PlacementCaseKind, string> = {
  employer_outage: 'Employer unreachable',
  changed_supervisor: 'Supervisor changed',
  unsafe_placement: 'Unsafe placement',
  disputed_entry: 'Disputed entry',
  device_loss: 'Device lost before sync',
  early_termination: 'Early termination',
};

export const CASE_ROUTE_TEXT: Record<PlacementCaseRoute, string> = {
  emergency: 'Emergency',
  transfer: 'Transfer',
  review: 'Review',
  explicit_incomplete: 'Explicit incomplete',
  truthful_loss: 'Truthful loss',
};

export const CASE_STATE_TEXT: Record<PlacementCase['state'], string> = {
  open: 'Open',
  routed: 'Routed',
  closed: 'Closed',
};

/**
 * Truthful device-loss statement: only entries the server held when the loss
 * was recorded count; a declared unsynced count is the learner's claim and
 * nothing is reconstructed from it.
 */
export function deviceLossText(c: Pick<PlacementCase, 'synced_entry_count' | 'declared_unsynced_count'>) {
  const held =
    c.synced_entry_count === null
      ? 'The server count of synced entries was not recorded.'
      : `The server holds ${c.synced_entry_count} synced ${c.synced_entry_count === 1 ? 'entry' : 'entries'}; only these count as evidence.`;
  const declared =
    c.declared_unsynced_count === null
      ? ''
      : ` The learner declares ${c.declared_unsynced_count} ${c.declared_unsynced_count === 1 ? 'entry was' : 'entries were'} never synced. Those are not saved and are not shown as saved.`;
  return held + declared;
}

/** A fresh client intent identity for one user action. */
export const newIntentId = () => crypto.randomUUID();
