/**
 * Wave b release-catalogue entries. Listing is not enabling: no manifest admits
 * one of these ids, so each route stays refused. The catalogue build check reads
 * release-catalogue.entries.ts as text and cannot follow an import, so that file
 * carries the same `waveBEntries` function; the spec beside this file holds the
 * two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { BACKEND_ARTIFACT_MEMBER } from '../release-catalogue.entries';

const DENIAL_SIGNAL = 'operation_gate_denied_total';

function waveBEntries(): CatalogueEntry[] {
  // [id, 'METHOD path', purpose, projection, duty when it differs]
  type Row = readonly [string, string, string, string, string?];
  interface Group {
    readonly requirement: string;
    readonly acceptance: readonly string[];
    readonly scope: CatalogueEntry['scope_kind'];
    readonly authentication: CatalogueEntry['authentication_class'];
    readonly data: string;
    readonly gates: readonly string[];
    readonly resource: string;
    readonly duty: string;
    readonly recovery: string;
    /** A route that only answers a refusal has no effect to declare. */
    readonly refusalOnly?: true;
    readonly writeGates?: readonly string[];
    readonly rows: readonly Row[];
  }
  const school = [
    'supabase-session',
    'release-applicability',
    'tenant-school-predicate',
  ];
  const platform = [
    'supabase-session',
    'release-applicability',
    'platform-operator',
  ];
  const schoolScope =
    'one school of the caller tenant, derived from the caller membership or the stored record';
  const published =
    'intent replay returns the same record; a stale or already published draft is a typed refusal';
  const groups: readonly Group[] = [
    {
      requirement: 'BP-SECURITY-VISITOR-ENTRY-001',
      acceptance: ['BP-SECURITY-VISITOR-ENTRY-AC-001'],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'TENANT_SECURITY_CONFIGURATION',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'a visitor-capability holder drafts; a different person the school named publishes',
      recovery: published,
      rows: [
        [
          'security.entry_procedure.draft.create',
          'POST /api/v1/security-ops/entry-procedures/drafts',
          'draft one version of the school entry procedure',
          'the stored draft',
        ],
        [
          'security.entry_procedure.publish',
          'POST /api/v1/security-ops/entry-procedures/drafts/:draftId/publish',
          'publish one entry procedure draft as the named approver',
          'the publication record',
        ],
        [
          'security.entry_procedure.draft.read',
          'GET /api/v1/security-ops/entry-procedures/drafts',
          'list the entry procedure drafts of the school',
          'a bounded page of drafts',
        ],
        [
          'security.entry_procedure.version.read',
          'GET /api/v1/security-ops/entry-procedures/versions',
          'list the published entry procedure versions of the school',
          'a bounded page of versions',
        ],
        [
          'security.entry_procedure.in_force.read',
          'GET /api/v1/security-ops/entry-procedures/in-force',
          'read the entry procedure the school uses now',
          'the version in force or a not-available state',
        ],
      ],
    },
    {
      requirement: 'BP-SECURITY-OPERATION-PRIVACY-001',
      acceptance: ['BP-SECURITY-OPERATION-PRIVACY-AC-001'],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'TENANT_SECURITY_CONFIGURATION',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'a record-capability holder drafts; a different person the school named publishes',
      recovery: published,
      rows: [
        [
          'security.retention_policy.draft.create',
          'POST /api/v1/security-ops/retention-policies/drafts',
          'draft one retention policy version with a period the school enters',
          'the stored draft',
        ],
        [
          'security.retention_policy.publish',
          'POST /api/v1/security-ops/retention-policies/drafts/:draftId/publish',
          'publish one retention policy draft as the named approver',
          'the publication record',
        ],
        [
          'security.retention_policy.draft.read',
          'GET /api/v1/security-ops/retention-policies/drafts',
          'list the retention policy drafts of the school',
          'a bounded page of drafts',
        ],
        [
          'security.retention_policy.version.read',
          'GET /api/v1/security-ops/retention-policies/versions',
          'list the published retention policy versions of one record kind',
          'a bounded page of versions',
        ],
        [
          'security.retention_policy.in_force.read',
          'GET /api/v1/security-ops/retention-policies/in-force',
          'read the retention policy in force for one record kind',
          'the version in force or a not-available state',
        ],
      ],
    },
    {
      requirement: 'BP-BLUEPRINT-0156-001',
      acceptance: ['BP-BLUEPRINT-0156-AC-001'],
      scope: 'PUBLICATION',
      authentication: 'CONTROL_PLANE',
      data: 'PLATFORM_SECURITY_CONFIGURATION',
      gates: platform,
      resource: 'the server deployment publication; no tenant data',
      duty: 'one platform operator drafts; a different operator approves',
      recovery: published,
      rows: [
        [
          'platform.security_profile.draft.create',
          'POST /api/v1/platform/security-profiles/drafts',
          'draft one security profile version',
          'the stored draft',
        ],
        [
          'platform.security_profile.publish',
          'POST /api/v1/platform/security-profiles/drafts/:draftId/publish',
          'approve one security profile draft as a second operator',
          'the publication record',
        ],
        [
          'platform.security_profile.draft.read',
          'GET /api/v1/platform/security-profiles/drafts',
          'list the drafts of one security profile',
          'a bounded page of drafts',
        ],
        [
          'platform.security_profile.version.read',
          'GET /api/v1/platform/security-profiles/versions',
          'list the published versions of one security profile',
          'a bounded page of versions',
        ],
        [
          'platform.security_profile.in_force.read',
          'GET /api/v1/platform/security-profiles/in-force',
          'read the security profile version the deployment is bound to',
          'the bound version',
        ],
      ],
    },
    {
      requirement: 'BP-BLUEPRINT-0423-001',
      acceptance: ['BP-BLUEPRINT-0423-AC-001'],
      scope: 'PUBLICATION',
      authentication: 'CONTROL_PLANE',
      data: 'PLATFORM_SECURITY_CONFIGURATION',
      gates: platform,
      resource: 'the server deployment publication; no tenant data',
      duty: 'one platform operator drafts; a different operator approves',
      recovery: published,
      rows: [
        [
          'platform.redirect_allowlist.draft.create',
          'POST /api/v1/platform/redirect-allowlist/drafts',
          'draft one complete redirect origin list for a surface',
          'the stored draft',
        ],
        [
          'platform.redirect_allowlist.publish',
          'POST /api/v1/platform/redirect-allowlist/drafts/:draftId/publish',
          'approve one redirect allowlist draft as a second operator',
          'the publication record',
        ],
        [
          'platform.redirect_allowlist.draft.read',
          'GET /api/v1/platform/redirect-allowlist/drafts',
          'list the redirect allowlist drafts of one surface',
          'a bounded page of drafts',
        ],
        [
          'platform.redirect_allowlist.version.read',
          'GET /api/v1/platform/redirect-allowlist/versions',
          'list the published redirect allowlist versions of one surface',
          'a bounded page of versions',
        ],
        [
          'platform.redirect_allowlist.in_force.read',
          'GET /api/v1/platform/redirect-allowlist/in-force',
          'read the redirect origins in force for one surface',
          'the version in force or a not-available state',
        ],
      ],
    },
    {
      requirement: 'BP-FACILITY-WORK-ORDER-001',
      acceptance: ['BP-FACILITY-WORK-ORDER-AC-001'],
      scope: 'TENANT_SCHOOL_RESOURCE',
      authentication: 'USER',
      data: 'TENANT_SECURITY_RECORD',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'a current school appointment decides; the appointee never appoints themselves',
      recovery:
        'intent replay returns the same record; a stale version is refused',
      rows: [
        [
          'facility.workorder_type.publish',
          'POST /api/v1/security-ops/work-order-types',
          'publish the next version of one work-order type',
          'the published type version',
          'one appointed person publishes; no second approver is named',
        ],
        [
          'facility.workorder_type.read',
          'GET /api/v1/security-ops/work-order-types',
          'list the work-order type versions of the school',
          'a bounded page of versions',
        ],
        [
          'facility.workorder.safety.record',
          'POST /api/v1/security-ops/work-orders/:id/safety-decisions',
          'record or correct one site-safety decision',
          'the appended decision',
          'an appointed holder who is not the assignee or completer; the order creator is not yet excluded',
        ],
        [
          'facility.workorder.safety.read',
          'GET /api/v1/security-ops/work-orders/:id/safety-decisions',
          'read the safety decision history of one work order',
          'a bounded page of decisions',
        ],
      ],
    },
    {
      requirement: 'BP-SECURITY-ROUND-001',
      acceptance: ['BP-SECURITY-ROUND-AC-001'],
      scope: 'TENANT_SCHOOL_RESOURCE',
      authentication: 'USER',
      data: 'TENANT_SECURITY_RECORD',
      gates: [...school, 'school-named-approver'],
      resource: schoolScope,
      duty: 'a named approver who is not the assigned officer',
      recovery: 'intent replay returns the same assignment or revocation',
      rows: [
        [
          'security.round.assignment.issue',
          'POST /api/v1/security-ops/round-appointments',
          'assign one officer to one guard round',
          'the assignment id and replay outcome',
        ],
        [
          'security.round.assignment.read',
          'GET /api/v1/security-ops/round-appointments',
          'list the round assignments of the school for approvers',
          'a bounded page of assignments',
        ],
        [
          'security.round.assignment.revoke',
          'POST /api/v1/security-ops/round-appointments/:id/revoke',
          'append the revocation of one round assignment',
          'the revocation and replay outcome',
        ],
        [
          'security.round.assignment.reassign',
          'POST /api/v1/security-ops/round-appointments/:id/reassign',
          'revoke and reassign one round in one transaction',
          'the revocation and the new assignment id',
        ],
      ],
    },
    {
      requirement: 'BP-BLUEPRINT-0414-001',
      acceptance: ['BP-BLUEPRINT-0414-AC-001'],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'TENANT_OPERATION_EVIDENCE',
      gates: [...school, 'school-named-approver'],
      writeGates: ['evidence-pipeline'],
      resource: schoolScope,
      duty: 'a named collector who did not produce the evidence',
      recovery:
        'intent replay returns the same publication; a correction supersedes',
      rows: [
        [
          'audit.operation_evidence.publish',
          'POST /api/v1/audit/operation-evidence/publications',
          'publish one validated, artifact-bound evidence link',
          'the publication without digests or scope columns',
        ],
        [
          'audit.operation_evidence.read',
          'GET /api/v1/audit/operation-evidence/publications',
          'list the evidence publications of the school',
          'a bounded page without digests or scope columns',
        ],
      ],
    },
    {
      requirement: 'BP-REPORT-CARD-ISSUE-001',
      acceptance: ['BP-REPORT-CARD-ISSUE-AC-001'],
      scope: 'TENANT_SCHOOL_RESOURCE',
      authentication: 'USER',
      data: 'TENANT_ACADEMIC_RECORD',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'the preparer, issuer or recipient never approves or records their own work',
      recovery:
        'intent replay returns the same record; a concurrent decision asks for a retry',
      rows: [
        [
          'reportcard.delivery.policy.draft.create',
          'POST /api/v1/report-cards/deliveries/policy-drafts',
          'save one delivery policy draft',
          'the stored draft',
        ],
        [
          'reportcard.delivery.policy.draft.read',
          'GET /api/v1/report-cards/deliveries/policy-drafts',
          'list the delivery policy drafts of the school',
          'a bounded page of drafts',
        ],
        [
          'reportcard.delivery.policy.publish',
          'POST /api/v1/report-cards/deliveries/policy-versions',
          'publish one stored delivery policy draft',
          'the published policy version',
        ],
        [
          'reportcard.delivery.policy.version.read',
          'GET /api/v1/report-cards/deliveries/policy-versions',
          'list the delivery policy versions of the school',
          'a bounded page of versions',
        ],
        [
          'reportcard.delivery.observation.record',
          'POST /api/v1/report-cards/deliveries/observations',
          'record a pending or failed delivery observation of one issue',
          'the observation without recipient identity',
        ],
        [
          'reportcard.delivery.observation.read',
          'GET /api/v1/report-cards/deliveries/observations',
          'list the delivery observations of one issue',
          'a bounded page of observations',
        ],
      ],
    },
    {
      requirement: 'BP-PWA-OFFLINE-BOUNDARY-001',
      acceptance: [
        'BP-PWA-OFFLINE-BOUNDARY-AC-001',
        'BP-NATIVE-OFFLINE-BOUNDARY-AC-001',
      ],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'NO_TENANT_DATA',
      gates: ['supabase-session', 'release-applicability', 'counsel-policy'],
      resource: 'no record; the request takes no value',
      duty: 'none admitted until counsel decides the retention basis',
      recovery: 'no effect; the refusal repeats',
      refusalOnly: true,
      rows: [
        [
          'offline.boundary.manifest.publish',
          'POST /api/v1/offline/boundaries',
          'refuse publication of a surface boundary',
          'a refusal only',
        ],
      ],
    },
    {
      requirement: 'BP-OFFLINE-DOCUMENT-CUSTODY-001',
      acceptance: ['BP-OFFLINE-DOCUMENT-CUSTODY-AC-001'],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'NO_TENANT_DATA',
      gates: ['supabase-session', 'release-applicability', 'counsel-policy'],
      resource: 'no record; the request takes no value',
      duty: 'none admitted until counsel decides the retention basis',
      recovery: 'no effect; the refusal repeats',
      refusalOnly: true,
      rows: [
        [
          'sync.retained_report.create',
          'POST /api/v1/sync/retained-reports',
          'refuse creation of a retained report',
          'a refusal only',
        ],
      ],
    },
  ];
  return groups.flatMap((group) =>
    group.rows.map(([id, binding, purpose, projection, duty]) => {
      const writes = binding.startsWith('POST ') && !group.refusalOnly;
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: BACKEND_ARTIFACT_MEMBER,
        binding,
        client_versions: [],
        requirement_id: group.requirement,
        acceptance_ids: group.acceptance,
        scope_kind: group.scope,
        authentication_class: group.authentication,
        dependencies: [],
        data_class: group.data,
        effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: writes ? 'INTENT_ID' : 'NONE',
        gates: [
          ...group.gates,
          ...(writes
            ? ['intent-idempotency', ...(group.writeGates ?? [])]
            : []),
          'manifest-admission',
        ],
        audit_policy: 'denial-audited-no-payload',
        signals: [DENIAL_SIGNAL],
        recovery_path:
          writes || group.refusalOnly ? group.recovery : 'repeat the read',
        purpose,
        resource_scope: group.resource,
        duty_separation:
          duty ??
          (writes || group.refusalOnly
            ? group.duty
            : 'a read; it names no second actor'),
        projection,
        effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    }),
  );
}

export const WAVE_B_ENTRIES: readonly CatalogueEntry[] = waveBEntries();
