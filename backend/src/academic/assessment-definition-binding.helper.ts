/**
 * BPA-ACADEMIC-STRUCTURE D3 - assessment definitions bound to a policy version.
 *
 * Pure binding logic: an assessment is defined against a period, subject,
 * cohort, component and the CURRENT policy version. Invalid maximum, weight,
 * date, a missing live assignment, a stale policy, a collision and a stale base
 * version refuse with a typed code. A change to a definition with grades creates
 * version N+1 and keeps version N. No I/O; the live assignment and the grade
 * count are facts the service passes in.
 *
 * Spec: FR-002, FR-005, US-02.2 (BP-ASSESSMENT-DEFINE-001). Persistence needs
 * the catalogue rebind (STRUCT-CATALOGUE-REBIND).
 */
import type { Prisma } from '@prisma/client';
import {
  checkBaseVersion,
  parseCalendarDate,
  refuse,
  ok,
  resolveComponentWeight,
  validateMaximum,
  validateWeight,
  validateWeightSet,
  type Verdict,
} from '../common/graph-academic-structure-policy-helper';
import type { PolicyVersion } from './assessment-policy-versions.helper';

export interface DefinitionKey {
  period_id: string;
  subject_id: string;
  cohort_id: string;
  component_key: string;
}

export interface DefinitionDraft extends DefinitionKey {
  policy_version_id: string;
  max_score: unknown;
  unit: unknown;
  weight: unknown;
  assessment_date: unknown;
}

export interface DefinitionVersion extends DefinitionKey {
  definition_id: string;
  version: number;
  supersedes_version: number | null;
  policy_version_id: string;
  max_score: string;
  unit: string;
  weight: string;
  assessment_date: string;
}

export interface DefinitionFacts {
  /** Live staff assignment for the subject/cohort/period, read at commit. */
  has_live_assignment: boolean;
  /** Current definitions of the school leaf for the same period. */
  existing: DefinitionVersion[];
}

/**
 * FR-002: the component must be configured by the bound policy and the definition's weight must
 * equal the policy's exact weight for it. Unknown components refuse COMPONENT_UNKNOWN; a weight
 * that differs refuses WEIGHT_POLICY_MISMATCH. The policy weight, never the submitted one, is used.
 */
export function resolvePolicyWeight(
  policy: PolicyVersion,
  componentKey: string,
): Verdict<Prisma.Decimal> {
  if (!policy.weights.some((w) => w.component_key === componentKey)) {
    return refuse('COMPONENT_UNKNOWN');
  }
  const resolved = validateWeightSet(policy.weights, policy.required_total);
  if (!resolved.ok) return refuse(resolved.refusal);
  return resolveComponentWeight(resolved.value, componentKey);
}

/** Field validation shared by define and supersede. Exact decimals; a date inside the policy's effective range. */
function validateFields(
  draft: DefinitionDraft,
  policy: PolicyVersion,
): Verdict<null> {
  if (draft.policy_version_id !== policy.id) return refuse('POLICY_STALE');
  const maximum = validateMaximum(draft.max_score);
  if (!maximum.ok) return maximum;
  const weight = validateWeight(draft.weight);
  if (!weight.ok) return weight;
  const policyWeight = resolvePolicyWeight(policy, draft.component_key);
  if (!policyWeight.ok) return policyWeight;
  if (!weight.value.equals(policyWeight.value)) {
    return refuse('WEIGHT_POLICY_MISMATCH');
  }
  if (typeof draft.unit !== 'string' || draft.unit.trim() === '') {
    return refuse('UNIT_REQUIRED');
  }
  const date = parseCalendarDate(draft.assessment_date);
  if (!date.ok) return date;
  const inRange =
    date.value >= policy.effective_from &&
    (policy.effective_to === null || date.value < policy.effective_to);
  if (!inRange) return refuse('DATE_INVALID');
  return ok(null);
}

function sameKey(a: DefinitionKey, b: DefinitionKey): boolean {
  return (
    a.period_id === b.period_id &&
    a.subject_id === b.subject_id &&
    a.cohort_id === b.cohort_id &&
    a.component_key === b.component_key
  );
}

/** Defines a new assessment as version 1. */
export function defineAssessment(
  draft: DefinitionDraft,
  policy: PolicyVersion,
  facts: DefinitionFacts,
  definitionId: string,
): Verdict<DefinitionVersion> {
  if (!facts.has_live_assignment) return refuse('NO_ASSIGNMENT');
  const fields = validateFields(draft, policy);
  if (!fields.ok) return fields;
  if (facts.existing.some((d) => sameKey(d, draft))) return refuse('COLLISION');
  return ok(toVersion(draft, definitionId, 1, null));
}

export interface SupersedeOutcome {
  next: DefinitionVersion;
  /** true when grades exist: the change is an in-use supersession. */
  in_use: boolean;
  /** Version N stays readable and interpretable. */
  prior_version_retained: true;
}

/**
 * Supersedes the current version. `baseVersion` must equal `current.version`
 * (compare-and-set); a stale base writes nothing. The prior version object is
 * not mutated.
 */
export function supersedeAssessment(
  current: DefinitionVersion,
  baseVersion: number,
  draft: DefinitionDraft,
  policy: PolicyVersion,
  facts: DefinitionFacts,
  hasGrades: boolean,
): Verdict<SupersedeOutcome> {
  if (!facts.has_live_assignment) return refuse('NO_ASSIGNMENT');
  const base = checkBaseVersion(baseVersion, current.version);
  if (!base.ok) return base;
  if (!sameKey(current, draft)) return refuse('COLLISION');
  const fields = validateFields(draft, policy);
  if (!fields.ok) return fields;
  return ok({
    next: toVersion(
      draft,
      current.definition_id,
      current.version + 1,
      current.version,
    ),
    in_use: hasGrades,
    prior_version_retained: true,
  });
}

function toVersion(
  draft: DefinitionDraft,
  definitionId: string,
  version: number,
  supersedes: number | null,
): DefinitionVersion {
  return {
    definition_id: definitionId,
    version,
    supersedes_version: supersedes,
    period_id: draft.period_id,
    subject_id: draft.subject_id,
    cohort_id: draft.cohort_id,
    component_key: draft.component_key,
    policy_version_id: draft.policy_version_id,
    max_score: String(draft.max_score),
    unit: String(draft.unit).trim(),
    weight: String(draft.weight),
    assessment_date: String(draft.assessment_date),
  };
}
