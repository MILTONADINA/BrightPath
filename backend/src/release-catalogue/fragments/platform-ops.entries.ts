/**
 * Platform operations (feature 55 governed records): the school routes for
 * evidence holds and national exam results. Listing is not enabling: no
 * manifest admits one of these ids. The catalogue build check reads
 * release-catalogue.entries.ts as text and cannot follow an import, so that
 * file carries the same `platformOpsEntries` function; the spec beside this
 * file holds the two equal. The operator routes are not here: they wait for a
 * platform operator execution identity.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { BACKEND_ARTIFACT_MEMBER } from '../release-catalogue.entries';

const DENIAL_SIGNAL = 'operation_gate_denied_total';

function platformOpsEntries(): CatalogueEntry[] {
  // [id, 'METHOD path', purpose, projection]
  type Row = readonly [string, string, string, string];
  interface Group {
    readonly requirement: string;
    readonly acceptance: readonly string[];
    readonly data: string;
    readonly rows: readonly Row[];
  }
  const holds = 'schools/:organizationId/evidence-holds';
  const results = 'schools/:organizationId/kcse-results';
  const groups: readonly Group[] = [
    {
      requirement: 'BP-FILE-CLEANUP-001',
      acceptance: ['BP-FILE-CLEANUP-AC-001', 'GR-AC9'],
      data: 'TENANT_FILE_CUSTODY',
      rows: [
        [
          'files.evidence_hold.read',
          `GET /api/v1/${holds}`,
          'list the evidence hold versions of one school',
          'a bounded page of hold versions',
        ],
        [
          'files.evidence_hold.draft.create',
          `POST /api/v1/${holds}/drafts`,
          'draft one evidence hold or release on a record of the school',
          'the stored draft',
        ],
        [
          'files.evidence_hold.publish',
          `POST /api/v1/${holds}/drafts/:draftId/publication`,
          'publish one drafted hold or release as the named approver',
          'the publication record',
        ],
      ],
    },
    {
      // No register row names national exam results. BP-CAND-0351 is the
      // nearest one that names KCSE and requires independent admission.
      requirement: 'BP-CAND-0351',
      acceptance: ['GR-AC2', 'GR-AC4'],
      data: 'TENANT_ACADEMIC_RECORD',
      rows: [
        [
          'academic.national_exam_result.read',
          `GET /api/v1/${results}`,
          'list the national exam result versions of one school',
          'a bounded page of result versions',
        ],
        [
          'academic.national_exam_result.draft.create',
          `POST /api/v1/${results}/drafts`,
          'draft one learner exam result version',
          'the stored draft',
        ],
        [
          'academic.national_exam_result.publish',
          `POST /api/v1/${results}/drafts/:draftId/publication`,
          'publish one drafted exam result as the named approver',
          'the publication record',
        ],
      ],
    },
  ];
  return groups.flatMap((group) =>
    group.rows.map(([id, binding, purpose, projection]) => {
      const writes = binding.startsWith('POST ');
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: BACKEND_ARTIFACT_MEMBER,
        binding,
        client_versions: [],
        requirement_id: group.requirement,
        acceptance_ids: group.acceptance,
        scope_kind: 'TENANT_SCHOOL',
        authentication_class: 'USER',
        dependencies: [],
        data_class: group.data,
        effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: writes ? 'INTENT_ID' : 'NONE',
        gates: [
          'supabase-session',
          'release-applicability',
          'tenant-school-predicate',
          'school-authority',
          ...(writes ? ['intent-idempotency'] : []),
          'manifest-admission',
        ],
        audit_policy: 'denial-audited-no-payload',
        signals: [DENIAL_SIGNAL],
        recovery_path: writes
          ? 'intent replay returns the same record; a stale or already published draft is a typed refusal'
          : 'repeat the read',
        purpose,
        resource_scope:
          'one school of the caller tenant, named in the path and checked against the caller reach',
        duty_separation: writes
          ? 'a drafter the school authorizes; a different person the school named publishes'
          : 'a read; it names no second actor',
        projection,
        effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    }),
  );
}

export const PLATFORM_OPS_ENTRIES: readonly CatalogueEntry[] =
  platformOpsEntries();
