/**
 * ADR-007 section 6 / RELEASE-AUTH-AC-004 (INV-AUTHZ-043): deterministic,
 * server-derived profile selection. Each manifest is a complete profile and
 * is never unioned with another. For one selection context:
 *   1. the one STAGED cohort manifest whose cohort id AND revision exactly
 *      match the current durable assignment;
 *   2. otherwise the one cohort-free ENABLED manifest, "which may only be the
 *      `PUBLICATION` baseline: no cohort-free `ENABLED` manifest may serve a
 *      `TENANT` or `SCHOOL` operation (D10-3)": only a row whose verified
 *      signed scope is PUBLICATION is a tier-2 match;
 *   3. otherwise deny; more than one match at either tier denies.
 * The context is built only from trusted server state. Request headers,
 * query, token claims, paths and callback payloads are never read here.
 */
import type { SelectableManifest } from './release-authority.types';

export interface CohortAssignment {
  tenant_id: string;
  /** null = the assignment covers every school of the tenant. */
  school_id: string | null;
  /** null = an explicit unassignment row (rows are append-only). */
  cohort_id: string | null;
  revision: number;
  /** Fence generation that wrote the row; the newest row per scope wins. */
  generation: number;
  effective_from: Date;
  effective_to: Date;
}

/**
 * UNRESOLVED: the actor's durable scope is not known at this boundary (the
 * global ingress guard runs before authentication). A staged cohort profile
 * might then apply, so its existence makes the selection ambiguous.
 */
export type CohortContext =
  | { kind: 'UNRESOLVED' }
  /** Two distinct current assignments for the scope: always denies. */
  | { kind: 'AMBIGUOUS' }
  | {
      kind: 'RESOLVED';
      assignment: { cohort_id: string; revision: number } | null;
    };

export interface SelectionContext {
  target_key: string;
  cohort: CohortContext;
  now: Date;
}

export type SelectionDenial = 'NO_MATCH' | 'AMBIGUOUS' | 'COHORT_UNRESOLVED';

export type SelectionResult =
  | {
      selected: true;
      manifest: SelectableManifest;
      tier: 'STAGED_COHORT' | 'ENABLED_BASELINE';
    }
  | { selected: false; reason: SelectionDenial };

const within = (now: Date, from: Date, to: Date) =>
  from.getTime() <= now.getTime() && now.getTime() < to.getTime();

export function selectProfile(
  context: SelectionContext,
  manifests: readonly SelectableManifest[],
): SelectionResult {
  const eligible = manifests.filter(
    (m) =>
      m.target_key === context.target_key &&
      within(context.now, m.effective_from, m.effective_to),
  );
  const staged = eligible.filter(
    (m) => m.state === 'STAGED' && m.cohort !== null,
  );
  if (context.cohort.kind === 'AMBIGUOUS')
    return { selected: false, reason: 'AMBIGUOUS' };
  if (context.cohort.kind === 'UNRESOLVED') {
    if (staged.length > 0)
      return { selected: false, reason: 'COHORT_UNRESOLVED' };
  } else if (context.cohort.assignment) {
    const a = context.cohort.assignment;
    const matches = staged.filter(
      (m) =>
        m.cohort!.cohort_id === a.cohort_id &&
        m.cohort!.revision === a.revision,
    );
    if (matches.length > 1) return { selected: false, reason: 'AMBIGUOUS' };
    if (matches.length === 1)
      return { selected: true, manifest: matches[0], tier: 'STAGED_COHORT' };
  }
  const baseline = eligible.filter(
    (m) =>
      m.state === 'ENABLED' &&
      m.cohort === null &&
      m.scope_kind === 'PUBLICATION',
  );
  if (baseline.length > 1) return { selected: false, reason: 'AMBIGUOUS' };
  if (baseline.length === 1)
    return { selected: true, manifest: baseline[0], tier: 'ENABLED_BASELINE' };
  return { selected: false, reason: 'NO_MATCH' };
}

/**
 * Resolves the CURRENT durable cohort assignment for an exact tenant/school
 * scope. Recomputed on every switch or resource move, so a former scope's
 * cohort cannot follow the actor. A school-specific assignment wins over a
 * tenant-wide one; two distinct current assignments at the same level are
 * AMBIGUOUS, which the selector always denies.
 */
export function resolveCohort(
  assignments: readonly CohortAssignment[],
  scope: { tenant_id: string; school_id: string | null },
  now: Date,
): CohortContext {
  const current = latestPerScope(
    assignments.filter((a) => a.tenant_id === scope.tenant_id),
  ).filter(
    (a) =>
      a.cohort_id !== null && within(now, a.effective_from, a.effective_to),
  );
  const school = current.filter(
    (a) => a.school_id !== null && a.school_id === scope.school_id,
  );
  const tenantWide = current.filter((a) => a.school_id === null);
  const level = school.length > 0 ? school : tenantWide;
  const distinct = new Set(level.map((a) => `${a.cohort_id}#${a.revision}`));
  if (distinct.size > 1) return { kind: 'AMBIGUOUS' };
  const pick = level[0];
  return {
    kind: 'RESOLVED',
    assignment: pick?.cohort_id
      ? { cohort_id: pick.cohort_id, revision: pick.revision }
      : null,
  };
}

/**
 * Review F9: assignments are versioned rows. Only the newest generation per
 * exact (tenant, school) scope is current; rows sharing that generation all
 * count (and disagree into AMBIGUOUS).
 */
function latestPerScope(rows: readonly CohortAssignment[]): CohortAssignment[] {
  const newest = new Map<string, number>();
  for (const a of rows) {
    const k = `${a.tenant_id}|${a.school_id ?? '*'}`;
    newest.set(k, Math.max(newest.get(k) ?? -Infinity, a.generation));
  }
  return rows.filter(
    (a) => a.generation === newest.get(`${a.tenant_id}|${a.school_id ?? '*'}`),
  );
}
