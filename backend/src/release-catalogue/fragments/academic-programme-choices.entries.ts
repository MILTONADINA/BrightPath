/**
 * J084 (Feature 02 STRUCT-PROG-007): the two lists a programme drafter chooses
 * from, under the stored drafting grant. A catalogue entry grants nothing: a
 * release runtime serves an id only when its signed authority names it.
 *
 * release-catalogue.entries.ts carries a literal copy of the block below; the
 * spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION: each its own id, on no release list.
// no accepted review on file; ledger BM-402.
function programmeChoiceEntry(
  kind: 'department' | 'programme',
  words: Pick<CatalogueEntry, 'purpose' | 'projection'>,
): CatalogueEntry {
  const id = `university.programme.draft_choices.${kind}_list`;
  const family = `BP-TERTIARY-PROGRAMME-CHOICE-${kind.toUpperCase()}-LIST`;
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: `GET /api/v1/university/programmes/draft-choices/${kind}s`,
    client_versions: [],
    requirement_id: `${family}-001`,
    acceptance_ids: [`${family}-AC-001`],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'read the page again; nothing is written',
    resource_scope:
      'the one school where the caller holds academic.programme.draft, inside the session tenant',
    duty_separation: 'read-only; drafting a version is a separate operation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
    ...words,
  };
}

export const PROGRAMME_CHOICE_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  programmeChoiceEntry('department', {
    purpose: 'offer the departments a programme draft chooses from',
    projection: 'a keyset page of at most 100 department ids, names and codes',
  }),
  programmeChoiceEntry('programme', {
    purpose: 'offer the published programmes a new version is drafted from',
    projection: 'a keyset page of at most 100 programmes as in force',
  }),
];
