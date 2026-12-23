/**
 * Release-catalogue entries of the routes the staff permission authority
 * sources added (feature 30 FR-062). An entry grants, admits and enables
 * nothing: each operation stays refused until an activated manifest admits its
 * exact id. Type imports and literal data only, like the catalogue itself.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

export const AUTHORITY_SOURCES_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'profile.locale.evidence_submit',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/profile/locales/:locale/evidence-submissions',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0024-001',
    acceptance_ids: ['BP-BLUEPRINT-0024-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-draft-and-control-audit',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same intent; a stored draft is never changed or removed',
    purpose: 'store locale evidence for another operator to admit',
    resource_scope: 'server deployment publication; one append-only draft row',
    duty_separation:
      'live profile.locale.submit roster entry; the submitter never admits it',
    projection: 'draft id, kind, content digest and time',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:profile.locale.evidence_submit',
  },
  {
    catalogue_operation_id: 'operations.signal_inventory.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/ops/signal-inventory-drafts',
    client_versions: [],
    // Not BP-OPS-SIGNAL-001: that id is on the first-school list, so a release
    // root built from the list would enable this write. This id is on none.
    requirement_id: 'BP-BLUEPRINT-0420-001',
    acceptance_ids: ['BP-BLUEPRINT-0420-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-draft-and-control-audit',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same intent; a stored draft is never changed or removed',
    purpose: 'store a signal inventory for another operator to approve',
    resource_scope: 'server deployment publication; one append-only draft row',
    duty_separation:
      'live ops.signal_inventory.draft roster entry; the author never approves it',
    projection: 'draft id, kind, content digest and time',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:operations.signal_inventory.draft',
  },
  {
    catalogue_operation_id: 'release.manifest.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/control/manifest-drafts',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TRUST-001',
    acceptance_ids: ['BP-RELEASE-AC-006'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-draft-and-control-audit',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same intent; a stored draft is never changed or removed',
    purpose: 'store manifest bytes for another operator to admit',
    resource_scope: 'server deployment publication; one append-only draft row',
    duty_separation:
      'live release.manifest.draft roster entry; the drafter never admits or transitions it',
    projection: 'draft id, kind, content digest and time',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:release.manifest.draft',
  },
];
