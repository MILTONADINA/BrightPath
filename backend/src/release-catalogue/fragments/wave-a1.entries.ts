/**
 * Release catalogue entries of wiring wave a1: the governed school records
 * (feature 62 SR-001..SR-008) and the learner records (feature 03 FR-011..
 * FR-017). Catalogued so each route is known and classed; no profile,
 * admission set or manifest names any of these ids, so every one stays refused
 * in a release runtime.
 *
 * `requirement_id` and `acceptance_ids` are the clause ids of the feature spec:
 * neither record set has a requirement-register row (feature 62 says so).
 * Type imports only: the catalogue check evaluates entries without imports.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type WaveA1Kind = 'draft' | 'publish' | 'list';

interface WaveA1Record {
  data_class: string;
  requirement_id: string;
  acceptance_ids: readonly string[];
  /** The record in words, for `purpose`. */
  subject: string;
  /** Who may draft, for `duty_separation`. */
  drafting: string;
  /** What a publication adds to the separation of drafter and publisher. */
  publishing: string;
}

const WAVE_A1_SCHOOL_RECORD = {
  requirement_id: 'SR-001',
  acceptance_ids: ['SR-AC2', 'SR-AC4', 'SR-AC5'],
};

const WAVE_A1_LEARNER_RECORD = {
  data_class: 'TENANT_LEARNER_RECORD',
  requirement_id: 'FR-011',
  acceptance_ids: ['LR-AC-1', 'LR-AC-3', 'LR-AC-4'],
  publishing: 'a second, school-named approver',
};

const WAVE_A1_DEPARTMENT: WaveA1Record = {
  ...WAVE_A1_SCHOOL_RECORD,
  data_class: 'TENANT_RECORD',
  subject: 'department membership',
  drafting: 'the department.manage grant of that school',
  publishing:
    'a school-named approver who is neither drafter nor the staff member',
};

const WAVE_A1_SUBJECT: WaveA1Record = {
  ...WAVE_A1_SCHOOL_RECORD,
  data_class: 'TENANT_RECORD',
  subject: 'staff subject assignment',
  drafting:
    'the staffing.subject_assignment.version.draft grant of that school',
  publishing:
    'a school-named approver who is neither drafter nor the staff member',
};

const WAVE_A1_MILESTONE: WaveA1Record = {
  ...WAVE_A1_SCHOOL_RECORD,
  data_class: 'TENANT_ACADEMIC_RECORD',
  subject: 'developmental milestone definition',
  drafting:
    'the institution.milestone_definition.version.draft grant of that school',
  publishing: 'a school-named approver who is not the drafter',
};

function waveA1Entry(
  id: string,
  binding: string,
  kind: WaveA1Kind,
  record: WaveA1Record,
): CatalogueEntry {
  const writes = kind !== 'list';
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding,
    client_versions: [],
    requirement_id: record.requirement_id,
    acceptance_ids: record.acceptance_ids,
    scope_kind: writes ? 'TENANT_SCHOOL_RESOURCE' : 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: record.data_class,
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      {
        draft: 'drafting-capability',
        publish: 'school-named-approver',
        list: 'drafting-or-approver-scope',
      }[kind],
      'manifest-admission',
      ...(writes ? ['intent-idempotency'] : []),
    ],
    audit_policy: writes
      ? 'atomic-record-version-and-audit'
      : 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: writes
      ? 'replay the same intent; correct by a new version, never rewrite history'
      : 'repeat the read',
    purpose: {
      draft: `draft one immutable version of a ${record.subject}`,
      publish: `publish one drafted ${record.subject} version`,
      list: `list ${record.subject} versions of one school`,
    }[kind],
    resource_scope:
      'the tenant of the verified principal and one school leaf of it',
    duty_separation: {
      draft: record.drafting,
      publish: record.publishing,
      list: 'drafters and named approvers of that school only',
    }[kind],
    projection: writes
      ? 'the one version written and its publication facts'
      : 'at most 100 versions with their publication facts',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

/** The three routes of one governed school record family. */
function waveA1SchoolRecord(
  id: string,
  path: string,
  record: WaveA1Record,
): CatalogueEntry[] {
  return [
    waveA1Entry(`${id}.draft`, `POST ${path}`, 'draft', record),
    waveA1Entry(
      `${id}.publish`,
      `POST ${path}/:versionId/publication`,
      'publish',
      record,
    ),
    waveA1Entry(`${id}.list`, `GET ${path}`, 'list', record),
  ];
}

export const WAVE_A1_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  // SR-011, FR-020: no register row; the act's own id (PENDING_REGISTRATION).
  {
    catalogue_operation_id: 'school.record_choices.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/school-records/choices',
    client_versions: [],
    requirement_id: 'school.record_choices.read',
    acceptance_ids: ['school.record_choices.read'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'drafting-or-approver-scope',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the people and names a school record screen may choose',
    resource_scope:
      'the tenant of the verified principal and the school the session acts in',
    duty_separation: 'drafters and named approvers of that school only',
    projection: 'at most 100 rows of id, display name and position',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:school.record_choices.read',
  },
  ...waveA1SchoolRecord(
    'staffing.department_membership.version',
    '/api/v1/staffing/schools/:organizationId/department-memberships/versions',
    WAVE_A1_DEPARTMENT,
  ),
  ...waveA1SchoolRecord(
    'staffing.subject_assignment.version',
    '/api/v1/staffing/schools/:organizationId/subject-assignments/versions',
    WAVE_A1_SUBJECT,
  ),
  ...waveA1SchoolRecord(
    'institution.milestone_definition.version',
    '/api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
    WAVE_A1_MILESTONE,
  ),
  waveA1Entry(
    'learner.achievement_record.version.draft',
    'POST /api/v1/learner-records/student-achievement/versions',
    'draft',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'learner achievement entry',
      drafting: 'the activity.result.record capability at that school',
    },
  ),
  waveA1Entry(
    'learner.certificate_record.version.draft',
    'POST /api/v1/learner-records/student-certificate/versions',
    'draft',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'school certificate statement',
      drafting:
        'the learner.certificate_record.version.draft grant of that school',
    },
  ),
  waveA1Entry(
    'learner.team_membership_record.version.draft',
    'POST /api/v1/learner-records/sports-team-membership/versions',
    'draft',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'sports team membership',
      drafting: 'the activity.participation.record capability at that school',
    },
  ),
  waveA1Entry(
    'learner.record.version.publish',
    'POST /api/v1/learner-records/:family/versions/:versionId/publication',
    'publish',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'learner record',
      drafting: 'the family drafting capability',
    },
  ),
  waveA1Entry(
    'learner.record.version.list',
    'GET /api/v1/learner-records/:family/versions',
    'list',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'learner record',
      drafting: 'the family drafting capability',
    },
  ),
];
