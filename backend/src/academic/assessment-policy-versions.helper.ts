/**
 * BPA-ACADEMIC-STRUCTURE D3 - immutable, effective-dated assessment policy versions.
 *
 * Pure version logic: publish the first version, supersede the current one at
 * a gap-free half-open boundary, and refuse a stale base. Prior versions are
 * never mutated or removed; a supersession returns a new list. No I/O.
 *
 * Persistence (versioned tables, RLS, leaf organization_id) is NOT here: it
 * needs the catalogue rebind (features/feature-02-academic-structure.md,
 * STRUCT-CATALOGUE-REBIND). Spec: FR-001, FR-005, US-02.1.
 */
import {
  checkBaseVersion,
  isNamedRoundingPolicy,
  parseCalendarDate,
  refuse,
  ok,
  validateWeightSet,
  type PolicyStatusSemantics,
  type Verdict,
  type WeightDefinition,
} from '../common/graph-academic-structure-policy-helper';

export interface PolicyVersion {
  id: string;
  version: number;
  effective_from: string;
  /** null while current; a later supersession sets it to the successor's effective_from. */
  effective_to: string | null;
  rounding_policy: string;
  required_total: string;
  weights: WeightDefinition[];
  status_semantics: PolicyStatusSemantics;
}

/** Caller-supplied draft; the id is assigned by the persistence layer. */
export type PolicyDraft = Omit<
  PolicyVersion,
  'id' | 'version' | 'effective_to'
>;

/** Validates everything a policy version must satisfy before it can be stored. */
export function validatePolicyDraft(draft: PolicyDraft): Verdict<null> {
  const from = parseCalendarDate(draft.effective_from);
  if (!from.ok) return from;
  if (!isNamedRoundingPolicy(draft.rounding_policy)) {
    return refuse('ROUNDING_POLICY_UNKNOWN');
  }
  const weights = validateWeightSet(draft.weights, draft.required_total);
  if (!weights.ok) return weights;
  return ok(null);
}

/**
 * Publishes the first version (no current version exists) or supersedes the
 * current one. `base_version` must equal the current version number. The
 * returned list is a new array; the previous version objects are untouched.
 */
export function publishOrSupersedePolicy(
  versions: PolicyVersion[],
  draft: PolicyDraft,
  id: string,
  baseVersion: number | null,
): Verdict<PolicyVersion[]> {
  const valid = validatePolicyDraft(draft);
  if (!valid.ok) return valid;

  if (versions.length === 0) {
    return ok([
      {
        ...draft,
        id,
        version: 1,
        effective_to: null,
      },
    ]);
  }

  const current = versions.find((v) => v.effective_to === null);
  if (!current) return refuse('POLICY_STALE');
  if (baseVersion === null) return refuse('STALE_BASE_VERSION');
  const base = checkBaseVersion(baseVersion, current.version);
  if (!base.ok) return base;
  // The new version must start strictly after the current one (gap-free, no overlap).
  if (draft.effective_from <= current.effective_from) {
    return refuse('DATE_INVALID');
  }
  const closed = versions.map((v) =>
    v.id === current.id
      ? { ...v, effective_to: draft.effective_from }
      : { ...v },
  );
  return ok([
    ...closed,
    {
      ...draft,
      id,
      version: current.version + 1,
      effective_to: null,
    },
  ]);
}
