/**
 * Release-catalogue entries of the calls of the academic set-up and role-grant
 * screens that had no row. release-catalogue.entries.ts is evaluated as text
 * and refuses a runtime import, so it carries a literal copy of the block
 * below; the spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-296, PROVISIONAL): each row cites its own
// id, is on no release list, and so is refused by every release runtime. An
// effect row may declare only INTENT_ID; its recovery_path says what replays.
const ACADEMIC_SCREEN_ROWS: ReadonlyArray<readonly string[]> = [
  [
    'publication.policy.template.read',
    'GET /api/v1/academic-publication/policy/template',
    'TENANT_ACADEMIC_RECORD',
    'NONE',
    'read the unsigned prefill of a school publication policy',
    'one school of the caller current school grant inside the session tenant',
    'read-only; nothing is stored or signed',
    'the fixed template values, never a school policy',
    'stateless read; no effect to replay',
  ],
  [
    'publication.policy.draft.read',
    'GET /api/v1/academic-publication/policy/drafts/open',
    'TENANT_ACADEMIC_RECORD',
    'NONE',
    'open the unsigned publication policy draft a second person signs',
    'one school of the caller current school grant inside the session tenant',
    'read-only; the signer is another person than the drafter',
    'the newest unsigned policy version or null',
    'stateless read; no effect to replay',
  ],
  [
    'publication.policy.draft.create',
    'POST /api/v1/academic-publication/policy/drafts',
    'TENANT_ACADEMIC_RECORD',
    'ZERO_OR_ONE',
    'record an unsigned publication policy version of one school',
    'one school of the caller current school grant inside the session tenant',
    'one grant holder records a draft; another person signs it',
    'the new unsigned policy version',
    'no intent id is replayed yet: a repeat appends one more unsigned version',
  ],
  [
    'publication.policy.sign',
    'POST /api/v1/academic-publication/policy/drafts/:id/sign',
    'TENANT_ACADEMIC_RECORD',
    'ZERO_OR_ONE',
    'sign one policy draft and supersede the prior signed version',
    'one school of the caller current school grant inside the session tenant',
    'the signer is another person than the drafter',
    'the signed policy version',
    'no intent id is replayed yet: signing a signed or superseded version is refused as a conflict',
  ],
  [
    'classes.class.read',
    'GET /api/v1/classes/:id',
    'TENANT_ACADEMIC_RECORD',
    'NONE',
    'read one class',
    'schools of the caller role row or current cohort grant inside the session tenant',
    'read-only; no second actor',
    'one class of a caller school',
    'stateless read; no effect to replay',
  ],
  [
    'identity.session.principal.revoke_all',
    'POST /api/v1/security/sessions/:userId/revoke-all',
    'TENANT_IDENTITY_RECORD',
    'ZERO_OR_ONE',
    'end every active session of one person at a school of the caller grant',
    'a person at a school of the caller current grant inside the session tenant',
    'one grant holder revokes; no second actor is named',
    'the count of ended sessions',
    'no intent id is replayed yet: a repeat finds no active session to end',
  ],
];

export const ACADEMIC_SCREEN_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  ACADEMIC_SCREEN_ROWS.map(
    ([
      id,
      binding,
      dataClass,
      effect,
      purpose,
      scope,
      duty,
      projection,
      recovery,
    ]) => ({
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      scope_kind: 'TENANT_SCHOOL',
      authentication_class: 'USER',
      dependencies: [],
      data_class: dataClass,
      effect_class: effect as CatalogueEntry['effect_class'],
      idempotency: effect === 'NONE' ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy:
        effect === 'NONE'
          ? 'denial-audited-no-payload'
          : 'mutation-and-denial-audited',
      signals: [DENIAL_SIGNAL],
      recovery_path: recovery,
      purpose,
      resource_scope: scope,
      duty_separation: duty,
      projection,
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    }),
  );
// ------------------------------------------------------------ end copied block
