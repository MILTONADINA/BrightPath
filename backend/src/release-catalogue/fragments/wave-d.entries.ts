/**
 * Catalogue rows of the wave d operations, all DISABLED: listing is not
 * enabling. No row has a boot rule and no manifest admits any id, so the
 * release admission gate refuses each one; admitting an exact id is an owner
 * act. release-catalogue.entries.ts carries the same rows, because
 * the build checks evaluate that file alone and cannot follow an import;
 * wave-d.entries.spec.ts keeps the two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type Family = Pick<
  CatalogueEntry,
  | 'requirement_id'
  | 'acceptance_ids'
  | 'scope_kind'
  | 'authentication_class'
  | 'data_class'
  | 'audit_policy'
  | 'recovery_path'
  | 'resource_scope'
  | 'duty_separation'
>;

// Feature 82's authorization row. Not BP-GRANT-ISSUE-001: that id is on list A,
// and a row carrying it joins the first release's operations.
const DUTY_PLATFORM: Family = {
  requirement_id: 'BP-BLUEPRINT-0420-001',
  acceptance_ids: ['BP-BLUEPRINT-0420-AC-001'],
  scope_kind: 'CONTROL_PLANE',
  authentication_class: 'CONTROL_PLANE',
  data_class: 'CONTROL_PLANE',
  audit_policy: 'append-only-draft-approval-publication-facts',
  recovery_path:
    'the same intent returns the first fact; a stale base is redrafted',
  resource_scope: 'platform rule versions; no tenant or school selector',
  duty_separation:
    'the approver differs from the drafter and the publisher from the approver',
};

const DUTY_SCHOOL: Family = {
  ...DUTY_PLATFORM,
  scope_kind: 'TENANT_SCHOOL',
  authentication_class: 'USER',
  data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
  resource_scope: 'one school of the session tenant',
  duty_separation:
    'approval and publication by a school-named approver, never the drafter',
};

const RELEASE_EVIDENCE: Family = {
  requirement_id: 'BP-BLUEPRINT-0430-001',
  acceptance_ids: ['BP-BLUEPRINT-0430-AC-001'],
  scope_kind: 'CONTROL_PLANE',
  authentication_class: 'CONTROL_PLANE',
  data_class: 'CONTROL_PLANE',
  audit_policy: 'atomic-record-and-control-plane-audit-fact',
  recovery_path:
    'the same intent returns the stored record; a correction supersedes it',
  resource_scope: 'one admitted release manifest and surface',
  duty_separation: 'only an authorised producer; no role label makes one',
};

// FR-023.b: each read the screen makes cites its own pending id (disabled).
// Ledger: feature 80 J200; supervisor ruling 2026-12-23, owner confirms before
// main.
const evidenceRead = (id: string): Family => ({
  ...RELEASE_EVIDENCE,
  requirement_id: id,
  acceptance_ids: [id],
  audit_policy: 'denial-audited-no-payload',
  recovery_path: 'repeat the read after session or roster refresh',
  resource_scope: 'platform control-plane list; no learner or money record',
});

const PROFILE_CELLS: Family = {
  requirement_id: 'BP-BLUEPRINT-0022-001',
  acceptance_ids: ['BP-BLUEPRINT-0022-AC-001'],
  scope_kind: 'CONTROL_PLANE',
  authentication_class: 'CONTROL_PLANE',
  data_class: 'CONTROL_PLANE',
  audit_policy: 'append-only-draft-publication-facts',
  recovery_path:
    'the same intent returns the first result; a new version supersedes',
  resource_scope: 'one profile key; platform scope with no tenant',
  duty_separation: 'a named approver publishes, never the drafter',
};

const COHORT_MEMBERSHIP: Family = {
  ...PROFILE_CELLS,
  requirement_id: 'BP-RELEASE-TRUST-001',
  acceptance_ids: ['BP-RELEASE-AC-006'],
  resource_scope: 'one tenant and cohort named by a platform-scope person',
  duty_separation:
    'a named approver with a verified change receipt, never the drafter',
};

const COMMUNICATION: Family = {
  requirement_id: 'BP-COMMS-PROVIDER-CHANNEL-001',
  acceptance_ids: ['BP-BLUEPRINT-0301-R02-AC-001'],
  scope_kind: 'TENANT_SCHOOL',
  authentication_class: 'USER',
  data_class: 'TENANT_RECORD',
  audit_policy: 'atomic-write-and-audit-row-no-recipient-identifiers',
  recovery_path:
    'the same intent returns the first result; a new version supersedes',
  resource_scope: 'one school of the session tenant',
  duty_separation: 'a school-named approver publishes, never the drafter',
};

/** A family's two-actor text belongs only to the operations that decide. */
const DECIDES = /\.(approve|publish|sign)$/;
const ONE_ACTOR = 'one authorised actor; this operation decides no draft';

interface Operation {
  id: string;
  binding: string;
  family: Family;
  /** Gates beyond the session and manifest admission every row has. */
  gates: readonly string[];
  purpose: string;
}

function entry(operation: Operation): CatalogueEntry {
  const write = operation.binding.startsWith('POST ');
  return {
    catalogue_operation_id: operation.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: operation.binding,
    client_versions: [],
    ...operation.family,
    // A platform row has no execution definition yet, so it is refused outright
    // in a release-restricted runtime.
    ...(operation.family.scope_kind === 'CONTROL_PLANE'
      ? { deny_only: true }
      : {}),
    duty_separation: DECIDES.test(operation.id)
      ? operation.family.duty_separation
      : ONE_ACTOR,
    dependencies: [],
    effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: write ? 'INTENT_ID' : 'NONE',
    gates: ['supabase-session', ...operation.gates, 'manifest-admission'],
    signals: ['operation_gate_denied_total'],
    purpose: operation.purpose,
    projection: 'declared response fields only; no request digest or intent',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${operation.id}`,
  };
}

const row = (
  family: Family,
  id: string,
  binding: string,
  purpose: string,
  ...gates: string[]
): CatalogueEntry => entry({ family, id, binding, purpose, gates });

const PLATFORM_RULES = 'access/duty-rules/platform/drafts';
const SCHOOL_RULES = 'access/duty-rules/school/drafts';
const CELLS = 'profile/cells';
const MEMBERSHIPS = 'control/cohort-memberships';
const AUDIENCES = 'communication/audiences';
const QUIET = 'communication/quiet-hours-policies';

export const WAVE_D_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  row(
    DUTY_PLATFORM,
    'access.duty_rules.platform.draft_list',
    `GET /api/v1/${PLATFORM_RULES}`,
    'read platform duty-rule drafts and their state',
    'live-platform-operator',
  ),
  row(
    DUTY_PLATFORM,
    'access.duty_rules.platform.draft',
    `POST /api/v1/${PLATFORM_RULES}`,
    'draft a platform duty-rule version',
    'live-platform-operator',
    'recent-reauth',
  ),
  row(
    DUTY_PLATFORM,
    'access.duty_rules.platform.approve',
    `POST /api/v1/${PLATFORM_RULES}/:id/approvals`,
    'approve a platform duty-rule draft',
    'live-platform-operator',
    'recent-reauth',
  ),
  row(
    DUTY_PLATFORM,
    'access.duty_rules.platform.publish',
    `POST /api/v1/${PLATFORM_RULES}/:id/publications`,
    'publish an approved platform duty-rule version',
    'live-platform-operator',
    'recent-reauth',
  ),
  row(
    DUTY_SCHOOL,
    'access.duty_rules.school.draft_list',
    `GET /api/v1/${SCHOOL_RULES}`,
    'read a school’s duty-rule drafts and their state',
    'school-drafter-or-named-approver',
  ),
  row(
    DUTY_SCHOOL,
    'access.duty_rules.school.draft',
    `POST /api/v1/${SCHOOL_RULES}`,
    'draft a school duty-rule version',
    'school-drafting-authority',
    'recent-reauth',
  ),
  row(
    DUTY_SCHOOL,
    'access.duty_rules.school.approve',
    `POST /api/v1/${SCHOOL_RULES}/:id/approvals`,
    'approve a school duty-rule draft',
    'school-named-approver',
    'recent-reauth',
  ),
  row(
    DUTY_SCHOOL,
    'access.duty_rules.school.publish',
    `POST /api/v1/${SCHOOL_RULES}/:id/publications`,
    'publish an approved school duty-rule version',
    'school-named-approver',
    'recent-reauth',
  ),
  row(
    RELEASE_EVIDENCE,
    'security.release_evidence.record',
    'POST /api/v1/security/release-evidence',
    'append one release evidence record',
    'release-evidence-producer',
  ),
  row(
    evidenceRead('security.release_evidence.read'),
    'security.release_evidence.read',
    'GET /api/v1/security/release-evidence',
    'read the release evidence of a surface',
    'operator-roster',
  ),
  row(
    evidenceRead('security.release_evidence.record_list'),
    'security.release_evidence.record_list',
    'GET /api/v1/security/release-evidence/records',
    'list release evidence records',
    'operator-roster',
  ),
  row(
    evidenceRead('security.release_evidence.release_list'),
    'security.release_evidence.release_list',
    'GET /api/v1/security/release-evidence/releases',
    'list admitted releases a record can name',
    'operator-roster',
  ),
  row(
    PROFILE_CELLS,
    'profile.cells.draft',
    `POST /api/v1/${CELLS}/drafts`,
    'draft a profile cell set',
    'named-platform-drafter',
  ),
  row(
    PROFILE_CELLS,
    'profile.cells.publish',
    `POST /api/v1/${CELLS}/drafts/:draftId/publication`,
    'publish a profile cell set as the next version',
    'named-platform-approver',
  ),
  row(
    PROFILE_CELLS,
    'profile.cells.draft_list',
    `GET /api/v1/${CELLS}/drafts`,
    'read profile cell drafts',
    'named-platform-drafter-or-approver',
  ),
  row(
    PROFILE_CELLS,
    'profile.cells.publication_list',
    `GET /api/v1/${CELLS}/publications`,
    'read profile cell publications',
    'named-platform-drafter-or-approver',
  ),
  row(
    COHORT_MEMBERSHIP,
    'release.cohort_membership.draft',
    `POST /api/v1/${MEMBERSHIPS}/drafts`,
    'draft a cohort membership change',
    'named-platform-drafter',
  ),
  row(
    COHORT_MEMBERSHIP,
    'release.cohort_membership.publish',
    `POST /api/v1/${MEMBERSHIPS}/drafts/:draftId/publication`,
    'publish a cohort membership change',
    'named-platform-approver',
    'verified-change-receipt',
  ),
  row(
    COHORT_MEMBERSHIP,
    'release.cohort_membership.draft_list',
    `GET /api/v1/${MEMBERSHIPS}/drafts`,
    'read cohort membership drafts',
    'named-platform-drafter-or-approver',
  ),
  row(
    COHORT_MEMBERSHIP,
    'release.cohort_membership.version_list',
    `GET /api/v1/${MEMBERSHIPS}/versions`,
    'read cohort membership versions',
    'named-platform-drafter-or-approver',
  ),
  // Own pending id (ledger BM-296): the signed change picker of FR-013 AC5.
  {
    ...row(
      COHORT_MEMBERSHIP,
      'release.cohort_membership.signed_change_list',
      `GET /api/v1/${MEMBERSHIPS}/drafts/:draftId/signed-changes`,
      'choose the signed change that publishes a membership draft',
      'named-platform-drafter-or-approver',
    ),
    requirement_id: 'release.cohort_membership.signed_change_list',
    acceptance_ids: ['release.cohort_membership.signed_change_list'],
  },
  row(
    COMMUNICATION,
    'communication.audience.draft',
    `POST /api/v1/${AUDIENCES}/drafts`,
    'draft a purpose-bound audience',
    'communication-dispatch-capability',
  ),
  row(
    COMMUNICATION,
    'communication.audience.publish',
    `POST /api/v1/${AUDIENCES}/drafts/:id/publish`,
    'publish an audience a second person drafted',
    'school-named-approver',
  ),
  row(
    COMMUNICATION,
    'communication.audience.draft_list',
    `GET /api/v1/${AUDIENCES}/drafts`,
    'read a school’s audience drafts',
    'named-approver-or-author',
  ),
  row(
    COMMUNICATION,
    'communication.audience.draft_member_list',
    `GET /api/v1/${AUDIENCES}/drafts/:id/members`,
    'read the members of an audience draft',
    'named-approver-or-author',
  ),
  row(
    COMMUNICATION,
    'communication.audience.list',
    `GET /api/v1/${AUDIENCES}`,
    'read a school’s published audiences',
    'named-approver-or-author',
  ),
  row(
    COMMUNICATION,
    'communication.quiet_hours.draft',
    `POST /api/v1/${QUIET}/drafts`,
    'draft a school quiet-hours policy',
    'communication-dispatch-capability',
  ),
  row(
    COMMUNICATION,
    'communication.quiet_hours.sign',
    `POST /api/v1/${QUIET}/drafts/:id/sign`,
    'sign a quiet-hours policy a second person drafted',
    'school-named-approver',
  ),
  row(
    COMMUNICATION,
    'communication.quiet_hours.draft_list',
    `GET /api/v1/${QUIET}/drafts`,
    'read a school’s quiet-hours drafts',
    'named-approver-or-author',
  ),
  row(
    COMMUNICATION,
    'communication.quiet_hours.list',
    `GET /api/v1/${QUIET}`,
    'read a school’s signed quiet-hours policies',
    'named-approver-or-author',
  ),
];
