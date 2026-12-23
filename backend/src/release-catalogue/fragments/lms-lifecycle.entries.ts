/**
 * Catalogue rows of the other LMS lifecycle routes, all DISABLED: listing is
 * not enabling. No row has a boot rule and no release list names these
 * operations or their requirement ids. The discussion-policy rows cite feature
 * 67 FR-002.a, which is PROVISIONAL until the owner confirms it.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone; lms-lifecycle.entries.spec.ts keeps the two equal.
 * Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type Shared = Pick<
  CatalogueEntry,
  | 'operation_class'
  | 'artifact_member'
  | 'client_versions'
  | 'scope_kind'
  | 'authentication_class'
  | 'dependencies'
  | 'data_class'
  | 'signals'
  | 'effect_time_revalidation'
>;

const SHARED: Shared = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  scope_kind: 'TENANT_SCHOOL_RESOURCE',
  authentication_class: 'USER',
  dependencies: [],
  data_class: 'TENANT_ACADEMIC_RECORD',
  signals: ['operation_gate_denied_total'],
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
};

type Requirement = Pick<CatalogueEntry, 'requirement_id' | 'acceptance_ids'>;
const cite = (id: string, ...also: string[]): Requirement => ({
  requirement_id: `BP-BLUEPRINT-${id}`,
  acceptance_ids: [id, ...also].map(
    (row) => `BP-BLUEPRINT-${row.replace(/-001$/, '')}-AC-001`,
  ),
});
/** Feature 66 FR-003: guardian access. */
const GUARDIAN = cite('0627-001');
/** Feature 66 FR-009.b (under FR-004): policy and accommodation decisions. */
const DECISION = cite('0628-001');
/** Feature 67 FR-002.a (PROVISIONAL): the appeal window and quarantine visibility. */
const DISCUSSION = cite('0661-001', '0661-APPEAL-001', '0661-QUARANTINE-001');
/** Feature 67 FR-014: completion evidence. */
const COMPLETION = cite('0662-001');
/** Feature 69 FR-004: media representation. */
const MEDIA = cite('0677-001');
/** Governance routes serve several families (FR-007, FR-005). */
const GOVERNANCE_PUBLISH = cite('0631-001', '0678-001');
/** Its reads also serve the release-owned capability profile (FR-001, FR-002). */
const GOVERNANCE_READ = cite('0631-001', '0678-001', '0625-001', '0626-001');
/** A real person, a live school of the tenant, inside their scope. */
const ACTOR_SCOPE = 'school-actor-scope';

const write = (
  id: string,
  path: string,
  purpose: string,
  requirement: Requirement,
  duty: string,
): CatalogueEntry => ({
  ...SHARED,
  ...requirement,
  catalogue_operation_id: id,
  binding: `POST /api/v1/lms/${path}`,
  effect_class: 'ZERO_OR_ONE',
  idempotency: 'INTENT_ID',
  gates: [
    'supabase-session',
    ACTOR_SCOPE,
    'intent-idempotency',
    'tenant-school-predicate',
    'manifest-admission',
  ],
  audit_policy: 'append-only-record-and-audit-fact',
  recovery_path:
    'intent replay returns the first version; a stale base version is refused',
  purpose,
  resource_scope: 'records of one school of the session tenant',
  duty_separation: duty,
  projection: 'the version receipt fields only',
  semantic_digest: `sem.v1:${id}`,
});

const read = (
  id: string,
  path: string,
  purpose: string,
  requirement: Requirement,
  scope = ACTOR_SCOPE,
): CatalogueEntry => ({
  ...SHARED,
  ...requirement,
  catalogue_operation_id: id,
  binding: `GET /api/v1/lms/${path}`,
  effect_class: 'NONE',
  idempotency: 'NONE',
  gates: [
    'supabase-session',
    scope,
    'read-only',
    'tenant-school-predicate',
    'manifest-admission',
  ],
  audit_policy: 'denial-audited-no-payload',
  recovery_path: 'stateless read; no effect to replay',
  purpose,
  resource_scope: 'records of one school of the session tenant',
  duty_separation: 'a read; no second actor',
  projection: 'the declared view fields only',
  semantic_digest: `sem.v1:${id}`,
});

/** current, version list and one version of one record family. */
const history = (
  id: string,
  path: string,
  what: string,
  requirement: Requirement,
  scope = ACTOR_SCOPE,
): CatalogueEntry[] => [
  read(
    `${id}.current_read`,
    `${path}/current`,
    `read the current ${what}`,
    requirement,
    scope,
  ),
  read(
    `${id}.versions.list`,
    `${path}/versions`,
    `list the ${what} versions`,
    requirement,
    scope,
  ),
  read(
    `${id}.version.read`,
    `${path}/versions/:version`,
    `read one ${what} version`,
    requirement,
    scope,
  ),
];

const TWO_PEOPLE = 'the requester drafts; a different named approver decides';
const NAMED = 'a named approver records; the preparer is another person';

export const LMS_LIFECYCLE_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  write(
    'lms.access.policy.publish',
    'access/policies',
    'draft or publish one LMS access policy version',
    DECISION,
    TWO_PEOPLE,
  ),
  write(
    'lms.access.guardian.decide',
    'access/guardian-decisions',
    'draft, approve or revoke one guardian material grant',
    GUARDIAN,
    TWO_PEOPLE,
  ),
  write(
    'lms.access.accommodation.decide',
    'access/accommodation-decisions',
    'draft, approve or revoke one learner accommodation',
    DECISION,
    TWO_PEOPLE,
  ),
  read(
    'lms.access.guardian.read',
    'access/guardian-access',
    "read the signed-in guardian's own grant",
    GUARDIAN,
  ),
  read(
    'lms.access.guardian.history.list',
    'access/guardian-decisions',
    'list one guardian decision chain',
    GUARDIAN,
  ),
  read(
    'lms.access.guardian.history.read',
    'access/guardian-decisions/:id',
    'read one guardian decision',
    GUARDIAN,
  ),
  ...history(
    'lms.access.policy',
    'access/policies/:family',
    'access policy',
    DECISION,
  ),
  ...history(
    'lms.access.accommodation',
    'access/students/:studentId/accommodation-decisions',
    'accommodation decision',
    DECISION,
  ),
  write(
    'lms.discussion.policy.publish',
    'evidence/discussion-policies',
    'publish one discussion policy version',
    DISCUSSION,
    NAMED,
  ),
  ...history(
    'lms.discussion.policy',
    'evidence/discussion-policies',
    'discussion policy',
    DISCUSSION,
  ),
  write(
    'lms.completion.evidence.record',
    'evidence/completion',
    'record one completion evidence version',
    COMPLETION,
    NAMED,
  ),
  ...history(
    'lms.completion.evidence',
    'evidence/completion',
    'completion evidence',
    COMPLETION,
  ),
  write(
    'lms.media.representation.record',
    'evidence/media-representations',
    'record one media representation version',
    MEDIA,
    NAMED,
  ),
  ...history(
    'lms.media.representation',
    'evidence/media-representations',
    'media representation',
    MEDIA,
  ),
  write(
    'lms.governance.version.publish',
    'governance/:family/versions',
    'publish or withdraw one governed LMS source version',
    GOVERNANCE_PUBLISH,
    NAMED,
  ),
  ...history(
    'lms.governance',
    'governance/:family',
    'governed LMS source',
    GOVERNANCE_READ,
    'school-role-scope',
  ),
];
