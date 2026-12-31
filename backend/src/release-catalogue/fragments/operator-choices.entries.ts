/**
 * Feature 08 FR-013: the list reads of the operator screens. Listing admits and
 * enables nothing; both are on no release list.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

function choiceRead(
  id: string,
  path: string,
  purpose: string,
  projection: string,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: `GET /api/v1/profile/operator-choices/${path}`,
    client_versions: [],
    requirement_id: id,
    acceptance_ids: [id],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'operator-roster', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose,
    resource_scope: 'platform control-plane list; no learner or money record',
    duty_separation:
      'live roster entry and stored grant of the screen capability',
    projection,
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: `sem.v1:${id}`,
  };
}

export const OPERATOR_CHOICES_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  choiceRead(
    'profile.operator_choices.schools',
    'schools',
    'choose a school by name on the tenant claims screen',
    'school id, name and cohort',
  ),
  choiceRead(
    'profile.operator_choices.profiles',
    'profiles',
    'choose a release profile on the claim check and budget screens',
    'profile name and version',
  ),
];
