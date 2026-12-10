import {
  resolveCohort,
  selectProfile,
  type CohortContext,
} from './profile-selector.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { trustedSelectable } from './release-authority-trust.helper';
import type {
  ReleaseAuthorityAdmission,
  ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import type { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  deploymentTargetKey,
  type SelectableManifest,
} from './release-authority.types';
import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import { AMENDMENT3_SETUP } from '../common/release-amendment3-ids';
import {
  executionProfiles,
  assertExecutionEnabled,
  type ResolvedExecution,
} from './release-authority-execution-boundary.helper';

/** What a gate decision reads, and how it refuses (the gate's own deny). */
export interface GateDecisionDeps {
  boot: ReleaseAuthorityBootSource;
  store: Pick<
    ReleaseAuthorityStore,
    'snapshot' | 'generation' | 'cohortAssignments'
  >;
  deny: (reason: string) => never;
}

type CohortActor = { tenant_id?: unknown; school_id?: unknown };

/**
 * ADR-007 section 7 decision for one operation. With no execution it is the
 * provisional pre-authentication ingress admission; with one it selects the
 * exact signed profile for the resolved scope and channel. Every refusal goes
 * through `deps.deny`, which records one reason and throws the registered
 * RELEASE_AUTHORITY_UNAVAILABLE response.
 */
export async function decideAdmission(
  deps: GateDecisionDeps,
  operationId: string | null,
  rawResponse: boolean,
  /** null at the pre-authentication ingress; the authenticated actor after. */
  execution: ResolvedExecution | null,
): Promise<ReleaseAuthorityAdmission> {
  const {
    policy_bytes,
    anchor_digest,
    observation,
    catalogue,
    target,
    artifact_manifest_digest,
  } = deps.boot;
  const verdict = verifyInstalledBootPolicy(
    policy_bytes,
    anchor_digest,
    observation,
  );
  if (!verdict.ok)
    return deps.deny(
      // Amendment 4 §8: a failed bootstrap leaves all three unavailable as
      // NOT_ENABLED. Keep detailed policy/receipt findings at installation.
      operationId !== null && PRE_PRINCIPAL_EXECUTION_IDS.includes(operationId)
        ? 'NOT_ENABLED'
        : (verdict.findings[0] ?? 'BOOT_POLICY_INVALID'),
    );
  if (!catalogue || !target || !artifact_manifest_digest)
    return deps.deny('DEPLOYMENT_IDENTITY_UNKNOWN');
  if (!operationId || !catalogue.ids.has(operationId))
    return deps.deny('NOT_CATALOGUED');
  const targetKey = deploymentTargetKey(target);
  let snapshot;
  try {
    snapshot = await deps.store.snapshot(targetKey);
  } catch {
    return deps.deny('AUTHORITY_STORE_UNAVAILABLE');
  }
  const trust = {
    policy: verdict.policy,
    policy_digest: verdict.policy_digest,
    artifact_manifest_digest,
  };
  const trusted = trustedSelectable(snapshot.manifests, trust);
  if (!execution) {
    if (
      !trusted.some((manifest) =>
        opensIngress(manifest, operationId, snapshot.now),
      )
    )
      return deps.deny('NOT_ENABLED');
    return {
      target_key: targetKey,
      manifest_digest: null,
      generation: snapshot.generation,
      operation_id: operationId,
      stream_bound: null,
    };
  }
  const scope = execution.identity.scope;
  const actor =
    scope.kind !== 'PUBLICATION'
      ? {
          tenant_id: scope.tenant_id,
          school_id: scope.kind === 'SCHOOL' ? scope.leaf_school_id : null,
        }
      : {};
  const cohort = await cohortFor(deps, targetKey, actor, snapshot.now);
  try {
    if ((await deps.store.generation(targetKey)) !== snapshot.generation)
      return deps.deny('FENCE_ADVANCED');
  } catch {
    return deps.deny('AUTHORITY_STORE_UNAVAILABLE');
  }
  const candidates = executionProfiles(trusted, trust, execution);
  const selection = selectProfile(
    { target_key: targetKey, cohort, now: snapshot.now },
    candidates,
  );
  if (!selection.selected) return deps.deny(selection.reason);
  if (!selection.manifest.enabled_operations.includes(operationId))
    return deps.deny('NOT_ENABLED');
  try {
    assertExecutionEnabled(selection.manifest, trust, execution);
  } catch {
    // A dependency, credential channel or re-verified profile refused the
    // execution: record it, never rethrow it unlabelled.
    return deps.deny('NOT_ENABLED');
  }
  const bound = selection.manifest.stream_bounds?.[operationId] ?? null;
  if (rawResponse) return deps.deny('RAW_RESPONSE_ADAPTER_NOT_INSTALLED');
  return {
    target_key: targetKey,
    manifest_digest: selection.manifest.manifest_digest,
    generation: snapshot.generation,
    operation_id: operationId,
    stream_bound: bound,
  };
}

/**
 * Does one trusted manifest open the pre-authentication ingress for the
 * operation? ADR-007 section 6: the three pre-principal operations are
 * "served by the cohort-free ENABLED PUBLICATION baseline ... and by no other
 * manifest", so for them only such a manifest counts; a STAGED or ENABLED
 * cohort manifest never opens stage one (it would tell a caller that a
 * cohort is staged while the baseline is gone). Every other operation keeps
 * the rule: an ENABLED or STAGED in-window manifest that lists it.
 */
function opensIngress(
  manifest: SelectableManifest,
  operationId: string,
  now: Date,
): boolean {
  if (!(
    manifest.effective_from <= now &&
    now < manifest.effective_to &&
    manifest.enabled_operations.includes(operationId)
  ))
    return false;
  if (PRE_PRINCIPAL_EXECUTION_IDS.includes(operationId) ||
      operationId === AMENDMENT3_SETUP.execution_operation_id)
    return (
      manifest.state === 'ENABLED' &&
      manifest.cohort === null &&
      manifest.scope_kind === 'PUBLICATION'
    );
  return manifest.state === 'ENABLED' || manifest.state === 'STAGED';
}

async function cohortFor(
  deps: GateDecisionDeps,
  targetKey: string,
  actor: CohortActor,
  now: Date,
): Promise<CohortContext> {
  const tenantId = typeof actor.tenant_id === 'string' ? actor.tenant_id : null;
  if (!tenantId) return { kind: 'RESOLVED', assignment: null };
  const schoolId = typeof actor.school_id === 'string' ? actor.school_id : null;
  try {
    const assignments = await deps.store.cohortAssignments(
      targetKey,
      tenantId,
      schoolId,
    );
    return resolveCohort(
      assignments,
      { tenant_id: tenantId, school_id: schoolId },
      now,
    );
  } catch {
    return deps.deny('AUTHORITY_STORE_UNAVAILABLE');
  }
}
