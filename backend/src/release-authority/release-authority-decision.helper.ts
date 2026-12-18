import {
  resolveCohort,
  selectProfile,
  type CohortContext,
} from './profile-selector.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { BOOT_POLICY_V2_SCHEMA } from './boot-policy-v2.helper';
import { installedBootRuntimePins as bootRuntimePins } from './installed-boot-runtime-pins.helper';
import { BOOT_POLICY_V3_SCHEMA } from './boot-policy-v3.helper';
import { BOOT_POLICY_V4_SCHEMA } from './boot-policy-v4.helper';
import { controlPlaneOperation } from './control-plane-execution.helper';
import { controlBootAdmission } from './control-plane-boot-admission.helper';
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
import { INSTALLED_PRE_PRINCIPAL_EXECUTION_IDS as PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import {
  executionProfiles,
  assertExecutionEnabled,
  resolveExecutionBoundary,
  type ResolvedExecution,
} from './release-authority-execution-boundary.helper';

/** What a gate decision reads, and how it refuses (the gate's own deny). */
export interface GateDecisionDeps {
  boot: ReleaseAuthorityBootSource;
  /** Installed authenticated adapter, never a request/configuration switch. */
  control_plane_installed?: boolean;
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
  const controlOperation = controlPlaneOperation(operationId);
  if (
    controlOperation &&
    ((verdict.policy.schema !== BOOT_POLICY_V2_SCHEMA &&
      verdict.policy.schema !== BOOT_POLICY_V3_SCHEMA &&
      verdict.policy.schema !== BOOT_POLICY_V4_SCHEMA) ||
      !verdict.policy.control_plane_operations.includes(controlOperation))
  )
    return deps.deny('NOT_ENABLED');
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
    ) {
      if (controlOperation && deps.control_plane_installed) {
        const admitted = await controlBootAdmission(
          deps.boot,
          deps.store,
          operationId,
          controlOperation,
        );
        if (admitted) return admitted;
      }
      return deps.deny('NOT_ENABLED');
    }
    return {
      target_key: targetKey,
      manifest_digest: null,
      generation: snapshot.generation,
      operation_id: operationId,
      stream_bound: null,
    };
  }
  const scope = execution.identity.scope;
  if (
    scope.kind === 'CONTROL_PLANE' &&
    (!controlOperation || scope.target_key !== targetKey)
  )
    return deps.deny('BINDING_MISMATCH');
  const actor =
    scope.kind === 'TENANT' || scope.kind === 'SCHOOL'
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
  if (
    !selection.selected ||
    !selection.manifest.enabled_operations.includes(operationId)
  ) {
    if (
      controlOperation &&
      scope.kind === 'CONTROL_PLANE' &&
      deps.control_plane_installed
    ) {
      const admitted = await controlBootAdmission(
        deps.boot,
        deps.store,
        operationId,
        controlOperation,
      );
      if (admitted) return admitted;
    }
    if (!selection.selected) return deps.deny(selection.reason);
    return deps.deny('NOT_ENABLED');
  }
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

/** What the point 10 question reads: never a deny callback, it only answers. */
export type ProfileQuestionDeps = Pick<GateDecisionDeps, 'boot' | 'store'>;

/** The request whose own admission decides, when the caller has one. */
export interface ProfileQuestionRequest {
  handler: Parameters<typeof resolveExecutionBoundary>[1];
  request: Parameters<typeof resolveExecutionBoundary>[2];
}

/** Thrown and caught inside the question only: the gate's deny callback must not return. */
class NotAdmitted extends Error {}

/**
 * The single ENABLED, cohort-free PUBLICATION manifest of the snapshot (the
 * tier `selectProfile` calls ENABLED_BASELINE), when it is trusted, in window,
 * lists the operation and is NOT the boot-installed bootstrap baseline.
 */
function enabledSignedProfile(
  manifests: readonly SelectableManifest[],
  operationId: string,
  now: Date,
  bootstrapBaseline: string | null,
): SelectableManifest | null {
  const publication = manifests.filter(
    (m) =>
      m.state === 'ENABLED' &&
      m.cohort === null &&
      m.scope_kind === 'PUBLICATION' &&
      m.effective_from <= now &&
      now < m.effective_to,
  );
  if (publication.length !== 1) return null;
  const [profile] = publication;
  return profile.manifest_digest !== bootstrapBaseline &&
    profile.enabled_operations.includes(operationId)
    ? profile
    : null;
}

/**
 * ADR-007 Amendment 4 point 10: is `operationId` opened by the ENABLED signed
 * release profile, as opposed to the boot-installed bootstrap baseline?
 *
 * With `asked` (the guarded request) the gate's own decision answers: the
 * same boot-policy verification, cohort, scope, surface, selection, fence and
 * execution checks as `decideAdmission`, and the manifest it selects must be
 * that ENABLED publication profile. Without a request (step-up issuance, where
 * the provisioning request does not exist yet) only the publication tier is
 * read; the guard and the commit still decide on the real request.
 *
 * It never throws and records no denial. An invalid boot policy, an unknown
 * deployment identity, an unreadable store, an untrusted, STAGED, expired or
 * superseded manifest, a cohort or school-scoped profile and an uncatalogued
 * operation all answer false, which leaves the first-school rule in force.
 */
export async function profileOpensOperation(
  deps: ProfileQuestionDeps,
  operationId: string,
  asked?: ProfileQuestionRequest,
): Promise<boolean> {
  try {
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
    if (!verdict.ok || !catalogue || !target || !artifact_manifest_digest)
      return false;
    if (!catalogue.ids.has(operationId)) return false;
    const snapshot = await deps.store.snapshot(deploymentTargetKey(target));
    const profile = enabledSignedProfile(
      trustedSelectable(snapshot.manifests, {
        policy: verdict.policy,
        policy_digest: verdict.policy_digest,
        artifact_manifest_digest,
      }),
      operationId,
      snapshot.now,
      bootRuntimePins(verdict.policy)?.bootstrap_baseline_digest ?? null,
    );
    if (!profile) return false;
    if (!asked) return true;
    const execution = await resolveExecutionBoundary(
      deps.boot.execution,
      asked.handler,
      asked.request,
    );
    if (
      execution.definition.kind !== 'HTTP' ||
      execution.definition.operation_id !== operationId
    )
      return false;
    const admission = await decideAdmission(
      {
        ...deps,
        deny: () => {
          throw new NotAdmitted();
        },
      },
      operationId,
      false,
      execution,
    );
    return admission.manifest_digest === profile.manifest_digest;
  } catch {
    return false;
  }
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
  if (PRE_PRINCIPAL_EXECUTION_IDS.includes(operationId))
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
