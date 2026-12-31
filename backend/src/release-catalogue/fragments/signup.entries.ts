/**
 * Release-catalogue entries of the mounted sign-up routes.
 *
 * All are DISABLED: a catalogue entry is identity and grants nothing.
 *
 * The release-catalogue build check evaluates release-catalogue.entries.ts as
 * text and refuses a runtime import, so that file carries a literal copy of the
 * block below; the spec beside this file holds the two equal.
 *
 * The five ceremony entries cite a requirement the register does not yet hold:
 * no register row describes a school signing itself up, and no first-school list
 * row may stand in for one. They wait on the pending-registration list of the
 * INV-AUTHZ-566 test (blocks main). No release list names the id, so no release
 * builder selects them. The commercial-policy routes have no register row either
 * and have no entry.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
/** Self sign-up: the trial standing read. Listing is not admission. */
const SIGNUP_TRIAL_ACCEPTANCE: readonly string[] = [
  'BP-SAAS-TRIAL-AC-001',
  'BP-BLUEPRINT-0086-R02-AC-001',
  'BP-BLUEPRINT-0106-R02-AC-001',
  'BP-BLUEPRINT-0468-R02-AC-001',
];

/** Proposed to the register owner; no register row carries these ids yet. */
export const SIGNUP_PROPOSED_REQUIREMENT = 'BP-TENANT-SELF-SIGNUP-001';
const SIGNUP_PROPOSED_ACCEPTANCE = 'BP-TENANT-SELF-SIGNUP-AC-001';

/** One step of the pre-school sign-up ceremony: no signed-in principal. */
function signupCeremonyEntry(
  id: string,
  binding: string,
  dataClass: string,
  purpose: string,
  projection: string,
): CatalogueEntry {
  const reads = binding.startsWith('GET ');
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: SIGNUP_PROPOSED_REQUIREMENT,
    acceptance_ids: [SIGNUP_PROPOSED_ACCEPTANCE],
    scope_kind: 'PUBLICATION',
    authentication_class: 'PUBLIC',
    dependencies: [],
    data_class: dataClass,
    effect_class: reads ? 'NONE' : 'ZERO_OR_ONE',
    idempotency: reads ? 'NONE' : 'INTENT_ID',
    gates: [
      'practice-admission',
      'bff-intake',
      'signup-custody',
      'signup-budget',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: reads
      ? 'stateless read; no effect to replay'
      : 'the server-held sign-up intent resumes at its last committed stage',
    purpose,
    resource_scope:
      'the one sign-up intent named by the server-held pre-school handle',
    duty_separation: 'a person acts only on their own sign-up',
    projection,
    effect_time_revalidation: ['PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

export const SIGNUP_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'signup.school-standing.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/practice/school-standing',
    client_versions: [],
    requirement_id: 'BP-SAAS-TRIAL-001',
    acceptance_ids: SIGNUP_TRIAL_ACCEPTANCE,
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_COMMERCIAL_STATE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'practice-admission',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'show one school its trial standing and days left',
    resource_scope: 'the one trial school of the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'state, days left, trial end and whether writing is allowed',
    effect_time_revalidation: ['ENTITLEMENT', 'PROFILE'],
    semantic_digest: 'sem.v1:signup.school-standing.read',
  },
  {
    catalogue_operation_id: 'signup.school-offer.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/practice/school-offer',
    client_versions: [],
    requirement_id: SIGNUP_PROPOSED_REQUIREMENT,
    acceptance_ids: [SIGNUP_PROPOSED_ACCEPTANCE],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_COMMERCIAL_STATE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'practice-admission',
      'founder-of-record',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'show the owner of record their school trial terms and price',
    resource_scope: 'the one trial school of the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'school, trial length, terms reference and approved price',
    effect_time_revalidation: ['ENTITLEMENT', 'PROFILE'],
    semantic_digest: 'sem.v1:signup.school-offer.read',
  },
  signupCeremonyEntry(
    'signup.intent.bootstrap',
    'POST /api/v1/practice/signup/bootstrap',
    'CREDENTIAL',
    'create the restricted custody of one new sign-up',
    'the sign-up stage and an HttpOnly custody cookie',
  ),
  signupCeremonyEntry(
    'signup.intent.resume',
    'GET /api/v1/practice/signup/resume',
    'PERSONAL_IDENTITY',
    'resume one server-held sign-up',
    'the sign-up stage only',
  ),
  signupCeremonyEntry(
    'signup.person.register',
    'POST /api/v1/practice/signup/register',
    'CREDENTIAL',
    'register one person in the bound sign-up',
    'the sign-up stage only',
  ),
  signupCeremonyEntry(
    'signup.person.confirm',
    'POST /api/v1/practice/signup/confirm',
    'CREDENTIAL',
    'confirm the mailbox of the person in the bound sign-up',
    'the sign-up stage only',
  ),
  signupCeremonyEntry(
    'signup.school.open',
    'POST /api/v1/practice/signup/school',
    'CREDENTIAL',
    'open one school on a published trial for the confirmed person',
    'the sign-up stage, the trial end and a school session cookie',
  ),
];
// ------------------------------------------------------------ end copied block
