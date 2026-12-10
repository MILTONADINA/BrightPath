/**
 * BPB-TERTIARY-EXAMINATION D3 domain composition (pure, non-activating).
 *
 * Applies the D2 policy rules (graph-tertiary-examination-policy-helper.ts) to
 * this feature's own catalogues: the declared tertiary exam relations (FR-002
 * schema and contract review) and the FR-022 adverse-case manifest. No service
 * calls it yet; no route, table or capability is added here. FR-002 schema
 * work stays blocked on an accepted migration decision (docs/history/PR-NOTES.md), so the
 * review below reports the current relations honestly as tenant-only.
 */
import {
  adverseCasesComplete,
  examSchemaScopeSafe,
  type AdverseSuiteEntry,
  type ExamRelationDescriptor,
} from '../common/graph-tertiary-examination-policy-helper';

/** Prefix of every relation this feature owns in backend/prisma/schema.prisma. */
export const TERTIARY_EXAM_RELATION_PREFIX = 'university_exam_';

const NON_REFERENCE_COLUMNS = [
  'id',
  'tenant_id',
  'organization_id',
  'intent_id',
];

const SCOPE_COLUMNS = ['tenant_id', 'organization_id'];

/** A version provenance column (e.g. version, policy_version, version_number). */
const VERSION_COLUMN = /(^|_)version(_number)?$/;

function modelBodies(schemaText: string): Map<string, string> {
  const bodies = new Map<string, string>();
  const pattern = /^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm;
  for (const match of schemaText.matchAll(pattern)) {
    bodies.set(match[1], match[2]);
  }
  return bodies;
}

function describeModel(relation: string, body: string): ExamRelationDescriptor {
  const lines = body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('//'));
  const columns = lines
    .filter((line) => !line.startsWith('@@'))
    .map((line) => line.split(/\s+/)[0]);
  const uniques = lines
    .filter((line) => line.startsWith('@@unique'))
    .map((line) => {
      const inner = /\[([^\]]*)\]/.exec(line)?.[1] ?? '';
      return inner
        .split(',')
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
    });
  const scope = SCOPE_COLUMNS.filter((c) => columns.includes(c));
  const references = columns
    .filter((c) => c.endsWith('_id') && !NON_REFERENCE_COLUMNS.includes(c))
    .map((c) => ({ columns: [...scope, c], target: c.replace(/_id$/, '') }));
  const versionColumn = columns.find((c) => VERSION_COLUMN.test(c)) ?? null;
  return { relation, columns, references, uniques, versionColumn };
}

/**
 * Relation descriptors for every model of this feature found in the given
 * schema text. A reference is assumed to carry exactly the scope keys its
 * relation has (tenant-only relations therefore have tenant-only references).
 */
export function describeTertiaryExamRelations(
  schemaText: string,
): ExamRelationDescriptor[] {
  const descriptors: ExamRelationDescriptor[] = [];
  for (const [name, body] of modelBodies(schemaText)) {
    if (name.startsWith(TERTIARY_EXAM_RELATION_PREFIX)) {
      descriptors.push(describeModel(name, body));
    }
  }
  return descriptors.sort((a, b) => a.relation.localeCompare(b.relation));
}

/** FR-002 review of the feature's current relations; makes no schema change. */
export function reviewTertiaryExamSchemaScope(schemaText: string) {
  return examSchemaScopeSafe(describeTertiaryExamRelations(schemaText));
}

const EXTENDED =
  'backend/src/university/university-exam-adverse-cases-extended.spec.ts';
const ADVERSE = 'backend/src/university/university-exam-adverse-cases.spec.ts';
const RESULTS =
  'backend/src/university/university-exam-results.service.spec.ts';

const covered = (
  case_id: string,
  source: string,
  expected_outcome: string,
): AdverseSuiteEntry => ({
  case_id,
  status: 'covered',
  expected_outcome,
  evidence_kind: 'service_behaviour_test',
  source,
});

const blocked = (case_id: string, why: string): AdverseSuiteEntry => ({
  case_id,
  status: 'blocked',
  expected_outcome: null,
  evidence_kind: `no_source: ${why}`,
  source: null,
});

/**
 * FR-022 adverse-case manifest. 'covered' names the in-repo spec that holds
 * the case (written, not yet independently run); 'blocked' means this
 * repository has no source for the case, so activation stays denied.
 */
export const TERTIARY_EXAM_ADVERSE_SUITE: readonly AdverseSuiteEntry[] = [
  blocked(
    'applicant_identity_duplicate_or_swap',
    'no applicant identity source',
  ),
  blocked(
    'qualification_equivalency_stale',
    'no qualification or equivalency source',
  ),
  covered(
    'reviewer_conflict',
    RESULTS,
    'conflicted reviewer approval refused; mark unchanged',
  ),
  blocked('offer_expired_or_corrected', 'no offer entity'),
  blocked(
    'enrolment_idempotency_cross_school_replay',
    'no leaf-school key on exam relations until FR-002 is unblocked',
  ),
  covered(
    'deferral_withdrawal_race',
    EXTENDED,
    'losing decision refused; winner and history kept',
  ),
  blocked('award_rule_source_result_correction', 'no award-rule source'),
  covered(
    'exam_window_boundary',
    ADVERSE,
    'boundary follows the stored inclusive/exclusive policy',
  ),
  covered(
    'venue_race',
    EXTENDED,
    'withdrawn evidence refuses publication; prior state kept',
  ),
  covered(
    'seat_race',
    EXTENDED,
    'overlapping learner seat refused despite matching counts',
  ),
  covered(
    'invigilator_replacement',
    EXTENDED,
    'expired authority or missing acknowledgment refused; history kept',
  ),
  covered(
    'accommodation_disclosure',
    ADVERSE,
    'only operational fields of a current decision',
  ),
  covered(
    'script_custody',
    EXTENDED,
    'interruption recorded as an attributable custody gap',
  ),
  covered(
    'result_supersession',
    EXTENDED,
    'correction inserts a new version; prior version kept',
  ),
];

/** Activation review over the manifest: false while any case is blocked. */
export function tertiaryExamActivationReview(
  suite: readonly AdverseSuiteEntry[] = TERTIARY_EXAM_ADVERSE_SUITE,
) {
  return adverseCasesComplete(suite);
}
