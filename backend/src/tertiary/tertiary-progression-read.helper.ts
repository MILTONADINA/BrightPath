import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  rolesForTertiaryCapability,
  type TertiaryCapability,
} from '../common/capabilities/tertiary-admission-progression.capabilities';
import {
  scopeCoversOrganization,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import type {
  TertiaryDecisionLineage,
  TertiaryDeferralItemView,
  TertiaryProgressionDecisionItemView,
  TertiaryProgressionEvidenceSummaryView,
} from './dto/tertiary-progression-read.dto';
import { successorIndex } from './tertiary-graduation-read.helper';

/**
 * Read-side helpers of the progression lane (feature 84: FR-008, FR-009,
 * FR-017, US-84.7, US-84.8). Pure: selects, row-to-view mappers, the
 * presentation hints. Nothing here derives a standing state from a GPA or
 * any other value; the views only project recorded decisions.
 */

/** No `evidence` body beyond the allowlisted keys, no `reason`, no `decided_by`. */
export const PROGRESSION_READ_SELECT = {
  id: true,
  learner_ref: true,
  kind: true,
  outcome_code: true,
  rule_version_id: true,
  calculation_version: true,
  evidence: true,
  support_start: true,
  support_end: true,
  notice_ref: true,
  appeal_until: true,
  version_no: true,
  supersedes_id: true,
  created_at: true,
} as const;

/** Minimal ordinary state only: no consequences, notice, policy or reason. */
export const DEFERRAL_READ_SELECT = {
  id: true,
  learner_ref: true,
  kind: true,
  outcome: true,
  effective_from: true,
  effective_to: true,
  version_no: true,
  supersedes_id: true,
} as const;

export interface ProgressionReadRow {
  id: string;
  learner_ref: string;
  kind: string;
  outcome_code: string;
  rule_version_id: string;
  calculation_version: string;
  evidence: unknown;
  support_start: Date | null;
  support_end: Date | null;
  notice_ref: string;
  appeal_until: Date;
  version_no: number;
  supersedes_id: string | null;
  created_at: Date;
}

export interface DeferralReadRow {
  id: string;
  learner_ref: string;
  kind: string;
  outcome: string;
  effective_from: Date;
  effective_to: Date | null;
  version_no: number;
  supersedes_id: string | null;
}

const day = (value: Date | null): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

const stringOrNull = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

/** Only the three allowlisted evidence keys; anything else stays server-side. */
export function evidenceSummary(
  evidence: unknown,
): TertiaryProgressionEvidenceSummaryView {
  const body =
    evidence !== null &&
    typeof evidence === 'object' &&
    !Array.isArray(evidence)
      ? (evidence as Record<string, unknown>)
      : {};
  return {
    calculation_version: stringOrNull(body.calculation_version),
    calculated_value: stringOrNull(body.calculated_value),
    source_ref: stringOrNull(body.source_ref),
  };
}

/** Appeal window state at `now`; no appeal-lodging operation exists yet. */
export function appealState(appealUntil: Date, now: Date): string {
  return appealUntil.getTime() > now.getTime()
    ? 'WINDOW_OPEN'
    : 'WINDOW_CLOSED';
}

export function progressionReadView(
  row: ProgressionReadRow,
  ruleVersions: Map<string, number>,
  successors: Map<string, string>,
  now: Date,
): TertiaryProgressionDecisionItemView {
  const supersededBy = successors.get(row.id) ?? null;
  return {
    id: row.id,
    learner_ref: row.learner_ref,
    kind: row.kind,
    outcome_code: row.outcome_code,
    rule_version_id: row.rule_version_id,
    rule_version_no: ruleVersions.get(row.rule_version_id) ?? null,
    calculation_version: row.calculation_version,
    evidence_summary: evidenceSummary(row.evidence),
    support_start: day(row.support_start),
    support_end: day(row.support_end),
    notice_ref: row.notice_ref,
    appeal_until: row.appeal_until.toISOString(),
    appeal_state: appealState(row.appeal_until, now),
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    superseded_by_id: supersededBy,
    status: supersededBy ? 'SUPERSEDED' : 'CURRENT',
    decided_at: row.created_at.toISOString(),
  };
}

/** Keep only the requested lineage (the page may come back shorter than `limit`). */
export function filterLineage<T extends { status: string }>(
  items: T[],
  lineage: TertiaryDecisionLineage | undefined,
): T[] {
  return lineage ? items.filter((item) => item.status === lineage) : items;
}

/**
 * Minimal ordinary deferral state. A reinstatement row reads REINSTATEMENT; a
 * deferral superseded by a reinstatement reads REINSTATED; a refusal reads
 * REFUSED; an approved, unsuperseded deferral reads DEFERRED.
 */
export function deferralState(
  row: DeferralReadRow,
  successorKind: string | undefined,
): string {
  if (row.kind === 'REINSTATEMENT') return 'REINSTATEMENT';
  if (row.outcome === 'REFUSED') return 'REFUSED';
  if (successorKind === 'REINSTATEMENT') return 'REINSTATED';
  return 'DEFERRED';
}

export function deferralReadView(
  row: DeferralReadRow,
  successors: Map<string, { id: string; kind: string }>,
): TertiaryDeferralItemView {
  const successor = successors.get(row.id);
  return {
    id: row.id,
    learner_ref: row.learner_ref,
    kind: row.kind,
    outcome: row.outcome,
    state: deferralState(row, successor?.kind),
    effective_from: day(row.effective_from) as string,
    effective_to: day(row.effective_to),
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    superseded_by_id: successor?.id ?? null,
  };
}

/** predecessor id -> successor id and kind. */
export function deferralSuccessorIndex(
  rows: { id: string; kind: string; supersedes_id: string | null }[],
): Map<string, { id: string; kind: string }> {
  const index = new Map<string, { id: string; kind: string }>();
  for (const row of rows) {
    if (row.supersedes_id)
      index.set(row.supersedes_id, { id: row.id, kind: row.kind });
  }
  return index;
}

export { successorIndex };

/**
 * Presentation hint only: does the caller hold `capability` in this school?
 * Built from the same per-row pairing the RolesGuard uses (a role row for
 * another school donates nothing). Every route re-checks its own capability.
 */
export function holdsTertiaryCapability(
  req: Pick<RoleScopedRequest, 'roleRows'>,
  capability: TertiaryCapability,
  organizationId: string,
): boolean {
  const roles = rolesForTertiaryCapability(capability);
  if (roles.length === 0) return false;
  const scope = scopeFromRoleRowsForCapabilities(req.roleRows ?? [], roles);
  return scopeCoversOrganization(scope, organizationId);
}
