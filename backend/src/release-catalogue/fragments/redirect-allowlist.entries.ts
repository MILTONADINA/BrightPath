/**
 * Catalogue rows of the six redirect allowlist routes (feature 33 FR-032,
 * J199). The requirement id is PENDING REGISTRATION (ledger BM-242); the
 * register is the owner's. release-catalogue.entries.ts carries the same
 * function, because the build checks evaluate that file alone; the spec beside
 * this file keeps the two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

function redirectAllowlistEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-242): no register row names this act yet.
  // On no release list, so a release-restricted runtime refuses every route.
  const shared = {
    operation_class: 'BUSINESS_HTTP',
    // Refused in release-restricted runtimes until an owner-signed release
    // profile names the operation (CTO default 19, 2026-12-31).
    deny_only: true,
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-REDIRECT-ALLOWLIST-PUBLISH-001',
    acceptance_ids: ['BP-REDIRECT-ALLOWLIST-PUBLISH-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_SECURITY_CONFIGURATION',
    signals: ['operation_gate_denied_total'],
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    resource_scope: 'the server deployment publication; no tenant data',
  } as const;
  const write = (id: string, path: string, purpose: string) => ({
    ...shared,
    catalogue_operation_id: id,
    binding: `POST /api/v1/platform/redirect-allowlist/${path}`,
    effect_class: 'ZERO_OR_ONE' as const,
    idempotency: 'INTENT_ID' as const,
    gates: [
      'bff-session-csrf',
      'live-platform-grant',
      'purpose-bound-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'append-only-record-and-audit-fact',
    recovery_path: 'intent replay returns the first answer',
    purpose,
    duty_separation: 'one operator drafts; a different operator approves',
    projection: 'the stored redirect allowlist record',
    semantic_digest: `sem.v1:${id}`,
  });
  const read = (id: string, path: string, purpose: string) => ({
    ...shared,
    catalogue_operation_id: id,
    binding: `GET /api/v1/platform/redirect-allowlist/${path}`,
    effect_class: 'NONE' as const,
    idempotency: 'NONE' as const,
    gates: [
      'supabase-session',
      'live-platform-grant',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    recovery_path: 'stateless read; no effect to replay',
    purpose,
    duty_separation: 'a read; no second actor',
    projection: 'the declared redirect allowlist fields only',
    semantic_digest: `sem.v1:${id}`,
  });
  return [
    write(
      'platform.redirect_allowlist.draft.create',
      'drafts',
      'draft one complete redirect origin list for a surface',
    ),
    write(
      'platform.redirect_allowlist.publish',
      'drafts/:draftId/publish',
      'approve one redirect allowlist draft as a second operator',
    ),
    {
      ...write(
        'platform.redirect_allowlist.end',
        'endings',
        'end one admitted origin of a surface',
      ),
      duty_separation: 'one operator; an ending only narrows the list',
    },
    read(
      'platform.redirect_allowlist.draft.read',
      'drafts',
      'list the redirect allowlist drafts of one surface',
    ),
    read(
      'platform.redirect_allowlist.version.read',
      'versions',
      'list the published redirect allowlist versions of one surface',
    ),
    read(
      'platform.redirect_allowlist.in_force.read',
      'in-force',
      'read the redirect origins in force for one surface',
    ),
  ];
}

export const REDIRECT_ALLOWLIST_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  redirectAllowlistEntries();
