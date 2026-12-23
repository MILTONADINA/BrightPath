/**
 * Release-catalogue entries of wiring wave a2: the locale record lifecycles
 * (feature 24), the subject catalogue and academic programmes (feature 02) and
 * the participation definition ceremony (feature 63).
 *
 * Every entry is DISABLED: a catalogue entry is identity and grants nothing.
 * No manifest, profile or entitlement list names any of these ids, so a
 * release runtime refuses all of them.
 *
 * CONDITION (CTO, wave a2 join): no privacy.legal_hold operation may be
 * admitted and no capability for it granted until erasure reads the
 * legal-hold register (gdpr-erasure.service.ts and
 * gdpr-erasure-case.guard.ts). Listing the approver family lets a school name a
 * person and nothing more, because publication is not admitted.
 *
 * The school levels and subjects rows of the first-school list are closed sets,
 * so the schema variants and the core-subject designation name the institution
 * model prerequisite instead. Which row owns them is the owner's to confirm.
 *
 * The release-catalogue build check evaluates release-catalogue.entries.ts as
 * text and refuses a runtime import, so that file carries a literal copy of
 * the block below; the spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
/** Wiring wave a2. Listing is not admission: nothing below is enabled. */
const WAVE_A2_ACCEPTANCE: Readonly<Record<string, readonly string[]>> = {
  'BP-INSTITUTION-MODEL-SEMANTICS-001': [
    'BP-INSTITUTION-MODEL-SEMANTICS-AC-001',
  ],
  'BP-RIGHTS-INTAKE-001': [
    'BP-RIGHTS-INTAKE-AC-001',
    'BP-BLUEPRINT-0349-R03-AC-001',
    'BP-BLUEPRINT-0434-R01-AC-001',
  ],
  'BP-RIGHTS-ERASE-001': [
    'BP-RIGHTS-ERASE-AC-001',
    'BP-BLUEPRINT-0349-R04-AC-001',
    'BP-BLUEPRINT-0434-R05-AC-001',
    'BP-BLUEPRINT-0489-R02-AC-001',
  ],
  'BP-TERTIARY-PROGRAMME-VERSION-001': ['BP-TERTIARY-PROGRAMME-VERSION-AC-001'],
  'BP-BLUEPRINT-0669-001': ['BP-BLUEPRINT-0669-AC-001'],
};

/** Who may reach the operation: decides scope, data class and gates. */
type WaveA2Family = 'PLATFORM' | 'HOLD' | 'SCHOOL';

interface WaveA2Operation {
  id: string;
  binding: string;
  requirement: string;
  family: WaveA2Family;
  write: boolean;
  after?: string;
  data: string;
  purpose: string;
  duty: string;
  view: string;
}

const WAVE_A2_GATES: Readonly<Record<WaveA2Family, readonly string[]>> = {
  PLATFORM: [
    'locale-policy-admission',
    'supabase-session',
    'live-platform-grant',
  ],
  HOLD: [
    'locale-policy-admission',
    'supabase-session',
    'locale-policy-capability',
    'tenant-school-predicate',
  ],
  SCHOOL: ['supabase-session', 'tenant-school-predicate'],
};

const WAVE_A2_REACH: Readonly<Record<WaveA2Family, string>> = {
  PLATFORM:
    'platform catalogue records of this deployment; no tenant or school is selected',
  HOLD: 'records of one leaf school the caller capability covers, inside the session tenant',
  SCHOOL:
    'records of one leaf school inside the session tenant; the server checks the school',
};

function waveA2Entry(op: WaveA2Operation): CatalogueEntry {
  const platform = op.family === 'PLATFORM';
  return {
    catalogue_operation_id: op.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: op.binding,
    client_versions: [],
    requirement_id: op.requirement,
    acceptance_ids: WAVE_A2_ACCEPTANCE[op.requirement] ?? [],
    scope_kind: platform ? 'PUBLICATION' : 'TENANT_SCHOOL_RESOURCE',
    authentication_class: platform ? 'CONTROL_PLANE' : 'USER',
    dependencies: op.after === undefined ? [] : [op.after],
    data_class: op.data,
    effect_class: op.write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: op.write ? 'INTENT_ID' : 'NONE',
    gates: [
      ...WAVE_A2_GATES[op.family],
      op.write ? 'intent-idempotency' : 'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: op.write
      ? 'intent replay returns the same record; a changed intent is refused'
      : 'stateless read; no effect to replay',
    purpose: op.purpose,
    resource_scope: WAVE_A2_REACH[op.family],
    duty_separation: op.duty,
    projection: op.view,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${op.id}`,
  };
}

const DRAFTER_NEVER_APPROVES =
  'the person who drafted a record never publishes it';
const NAMED_PUBLISHES =
  'only a person the school named publishes, never the drafter';
const READ_ONLY = 'read-only; no record is changed by this read';

const WAVE_A2_OPERATIONS: readonly WaveA2Operation[] = [
  {
    id: 'locale.schema_variant.draft',
    binding: 'POST /api/v1/platform/institution-schema-variants/drafts',
    requirement: 'BP-INSTITUTION-MODEL-SEMANTICS-001',
    family: 'PLATFORM',
    write: true,
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'draft one institution schema variant version',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the variant draft view only',
  },
  {
    id: 'locale.schema_variant.publish',
    binding:
      'POST /api/v1/platform/institution-schema-variants/drafts/:id/publish',
    requirement: 'BP-INSTITUTION-MODEL-SEMANTICS-001',
    family: 'PLATFORM',
    write: true,
    after: 'locale.schema_variant.draft',
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'publish one drafted institution schema variant version',
    duty: 'a second platform operator approves; never the drafter',
    view: 'the published variant version view only',
  },
  {
    id: 'locale.schema_variant.draft_list',
    binding: 'GET /api/v1/platform/institution-schema-variants/drafts',
    requirement: 'BP-INSTITUTION-MODEL-SEMANTICS-001',
    family: 'PLATFORM',
    write: false,
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'list institution schema variant drafts',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 variant drafts',
  },
  {
    id: 'locale.schema_variant.list',
    binding: 'GET /api/v1/platform/institution-schema-variants',
    requirement: 'BP-INSTITUTION-MODEL-SEMANTICS-001',
    family: 'PLATFORM',
    write: false,
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'list published institution schema variant versions',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 variant versions',
  },
  {
    id: 'locale.jurisdiction_profile.draft',
    binding: 'POST /api/v1/platform/jurisdiction-profiles/drafts',
    requirement: 'BP-RIGHTS-INTAKE-001',
    family: 'PLATFORM',
    write: true,
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'draft one jurisdiction profile version',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the profile draft view only',
  },
  {
    id: 'locale.jurisdiction_profile.publish',
    binding: 'POST /api/v1/platform/jurisdiction-profiles/drafts/:id/publish',
    requirement: 'BP-RIGHTS-INTAKE-001',
    family: 'PLATFORM',
    write: true,
    after: 'locale.jurisdiction_profile.draft',
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'publish one drafted jurisdiction profile version',
    duty: 'a second platform operator approves; never the drafter',
    view: 'the published profile version view only',
  },
  {
    id: 'locale.jurisdiction_profile.draft_list',
    binding: 'GET /api/v1/platform/jurisdiction-profiles/drafts',
    requirement: 'BP-RIGHTS-INTAKE-001',
    family: 'PLATFORM',
    write: false,
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'list jurisdiction profile drafts',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 profile drafts',
  },
  {
    id: 'locale.jurisdiction_profile.list',
    binding: 'GET /api/v1/platform/jurisdiction-profiles',
    requirement: 'BP-RIGHTS-INTAKE-001',
    family: 'PLATFORM',
    write: false,
    data: 'PLATFORM_LOCALE_CATALOGUE',
    purpose: 'list published jurisdiction profile versions',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 profile versions',
  },
  {
    id: 'privacy.legal_hold.draft',
    binding: 'POST /api/v1/privacy/legal-holds/drafts',
    requirement: 'BP-RIGHTS-ERASE-001',
    family: 'HOLD',
    write: true,
    data: 'TENANT_PRIVACY_RECORD',
    purpose: 'draft one legal hold of a school',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the hold draft view only',
  },
  {
    id: 'privacy.legal_hold.publish',
    binding: 'POST /api/v1/privacy/legal-holds/drafts/:id/publish',
    requirement: 'BP-RIGHTS-ERASE-001',
    family: 'HOLD',
    write: true,
    after: 'privacy.legal_hold.draft',
    data: 'TENANT_PRIVACY_RECORD',
    purpose: 'place one drafted legal hold in force',
    duty: NAMED_PUBLISHES,
    view: 'the hold view only',
  },
  {
    id: 'privacy.legal_hold.lift',
    binding: 'POST /api/v1/privacy/legal-holds/:id/lift',
    requirement: 'BP-RIGHTS-ERASE-001',
    family: 'HOLD',
    write: true,
    after: 'privacy.legal_hold.publish',
    data: 'TENANT_PRIVACY_RECORD',
    purpose: 'release one legal hold in force with its reason and evidence',
    duty: 'only a person the school named lifts, never the one who placed it',
    view: 'the released hold view only',
  },
  {
    id: 'privacy.legal_hold.draft_list',
    binding: 'GET /api/v1/privacy/legal-holds/drafts',
    requirement: 'BP-RIGHTS-ERASE-001',
    family: 'HOLD',
    write: false,
    data: 'TENANT_PRIVACY_RECORD',
    purpose: 'list the legal hold drafts of one school',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 hold drafts',
  },
  {
    id: 'privacy.legal_hold.list',
    binding: 'GET /api/v1/privacy/legal-holds',
    requirement: 'BP-RIGHTS-ERASE-001',
    family: 'HOLD',
    write: false,
    data: 'TENANT_PRIVACY_RECORD',
    purpose: 'list the legal holds of one school',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 holds',
  },
  {
    id: 'academic.subject_catalogue.draft',
    binding: 'POST /api/v1/subject-catalogue/drafts',
    requirement: 'BP-INSTITUTION-MODEL-SEMANTICS-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'draft whether one school treats a subject as core',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the draft view only',
  },
  {
    id: 'academic.subject_catalogue.publish',
    binding: 'POST /api/v1/subject-catalogue/drafts/:draftId/publish',
    requirement: 'BP-INSTITUTION-MODEL-SEMANTICS-001',
    family: 'SCHOOL',
    write: true,
    after: 'academic.subject_catalogue.draft',
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'publish one drafted core-subject designation',
    duty: NAMED_PUBLISHES,
    view: 'the published version view only',
  },
  {
    id: 'academic.subject_catalogue.draft_list',
    binding: 'GET /api/v1/subject-catalogue/drafts',
    requirement: 'BP-INSTITUTION-MODEL-SEMANTICS-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the core-subject drafts of one school',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 drafts with their publication',
  },
  {
    id: 'university.programme.draft',
    binding: 'POST /api/v1/university/programmes/drafts',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'draft one academic programme version',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the programme draft view only',
  },
  {
    id: 'university.programme.publish',
    binding: 'POST /api/v1/university/programmes/drafts/:draftId/publish',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: true,
    after: 'university.programme.draft',
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'publish one drafted academic programme version',
    duty: NAMED_PUBLISHES,
    view: 'the published version view only',
  },
  {
    id: 'university.programme.draft_list',
    binding: 'GET /api/v1/university/programmes/drafts',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the programme drafts of one school',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 programme drafts',
  },
  {
    id: 'university.programme.list',
    binding: 'GET /api/v1/university/programmes',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the programmes of one school as in force',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 programmes',
  },
  {
    id: 'analytics.participation_definition.draft',
    binding: 'POST /api/v1/analytics/participation/definition-drafts',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'draft one participation indicator definition',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the new draft id only',
  },
  {
    id: 'analytics.participation_definition.publish',
    binding:
      'POST /api/v1/analytics/participation/definition-drafts/:draftId/publication',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: true,
    after: 'analytics.participation_definition.draft',
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'publish one drafted participation indicator definition',
    duty: NAMED_PUBLISHES,
    view: 'the definition id and version number only',
  },
  {
    id: 'analytics.participation_definition.draft_list',
    binding: 'GET /api/v1/analytics/participation/definition-drafts',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the definition drafts of one school for its approvers',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 drafts',
  },
  {
    id: 'analytics.participation_definition.version_list',
    binding: 'GET /api/v1/analytics/participation/definition-versions',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the approved definition versions of one school',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 versions',
  },
];

export const WAVE_A2_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  WAVE_A2_OPERATIONS.map(waveA2Entry);
// ------------------------------------------------------------ end copied block
