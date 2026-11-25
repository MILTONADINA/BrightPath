import {
  Inject,
  Injectable,
  Logger,
  type ExecutionContext,
} from '@nestjs/common';
import type { ReleaseOperationAdmitter } from '../common/decorators/release-operation.decorator';
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import {
  releaseAuthorityUnavailable,
  isReleaseRestrictedRuntime,
} from '../common/guards/release-admission.guard';
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import {
  resolveCohort,
  selectProfile,
  type CohortContext,
} from './profile-selector.helper';
import { trustedSelectable } from './release-authority-trust.helper';
import {
  RELEASE_AUTHORITY_ADMISSION,
  RELEASE_AUTHORITY_BOOT,
  EXECUTION_IDENTITY_UNRESOLVED,
  catalogueOperationIdForRoute,
  usesRawResponse,
  type ReleaseAuthorityAdmission,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey } from './release-authority.types';
import {
  resolveExecutionBoundary,
  executionProfiles,
  assertExecutionEnabled,
  type ResolvedExecution,
} from './release-authority-execution-boundary.helper';

type GateRequest = {
  method?: string;
  route?: { path?: string };
  user?: { tenant_id?: unknown; school_id?: unknown };
  [RELEASE_AUTHORITY_ADMISSION]?: ReleaseAuthorityAdmission;
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * ADR-007 section 7 operation gate (INV-AUTHZ-043), consulted by the global
 * ReleaseAdmissionGuard in a release-restricted runtime for every non-probe
 * route. It admits only when: the boot policy verifies against its installed
 * anchor; the handler's catalogue operation id is in the deployed catalogue;
 * exactly one manifest is selected from state still trusted by this boot
 * (review F3); and that manifest enables the operation and dependencies for
 * the resolved scope/channel. Raw response/provider/byte paths remain denied.
 * Exact selection is always resolved after authentication by
 * `completeAdmission`. Durable state is read on every call (no
 * positive cache), timed by the database clock. Every refusal is the single
 * registered RELEASE_AUTHORITY_UNAVAILABLE response and logs only a reason
 * code (CLAUDE.md rule 8).
 */
@Injectable()
export class ReleaseAuthorityGate implements ReleaseOperationAdmitter {
  private readonly logger = new Logger(ReleaseAuthorityGate.name);

  constructor(
    private readonly store: ReleaseAuthorityStore,
    @Inject(RELEASE_AUTHORITY_BOOT)
    private readonly boot: ReleaseAuthorityBootSource,
  ) {}

  async admitRestricted(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return this.deny('NON_HTTP_TRANSPORT');
    const request = context.switchToHttp().getRequest<GateRequest>();
    const operationId = catalogueOperationIdForRoute(
      request.method,
      request.route?.path,
    );
    const rawResponse = usesRawResponse(
      context.getClass(),
      context.getHandler(),
    );
    const outcome = await this.decide(operationId, rawResponse, null);
    request[RELEASE_AUTHORITY_ADMISSION] = outcome;
    return true;
  }

  /**
   * Called after authentication and before the handler. Every ingress result
   * is provisional: installed authenticators/current relationship resolvers,
   * not user claims, determine exact scope and credential channel afresh.
   */
  async completeAdmission(context: ExecutionContext): Promise<void> {
    const request = context.switchToHttp().getRequest<GateRequest>();
    const admission = request[RELEASE_AUTHORITY_ADMISSION];
    if (!admission) {
      if (!isReleaseRestrictedRuntime(process.env)) return;
      if (
        new Reflector().getAllAndOverride<boolean>(
          RELEASE_AUTHORITY_PROBE_KEY,
          [context.getHandler(), context.getClass()],
        ) === true
      )
        return;
      return this.deny('ADMISSION_MISSING');
    }
    const rawResponse = usesRawResponse(
      context.getClass(),
      context.getHandler(),
    );
    const execution = await resolveExecutionBoundary(
      this.boot.execution,
      context.getHandler(),
      request,
    ).catch(() => this.deny(EXECUTION_IDENTITY_UNRESOLVED));
    if (
      execution.definition.kind !== 'HTTP' ||
      execution.definition.operation_id !== admission.operation_id
    )
      this.deny('BINDING_MISMATCH');
    request[RELEASE_AUTHORITY_ADMISSION] = await this.decide(
      admission.operation_id,
      rawResponse,
      execution,
    );
  }

  /** Workers and every reached child call independently; no parent admission is reused. */
  async admitExecution(
    handler: (...args: never[]) => unknown,
    input: object,
  ): Promise<ReleaseAuthorityAdmission> {
    const execution = await resolveExecutionBoundary(
      this.boot.execution,
      handler,
      input,
    );
    if (execution.definition.kind === 'HTTP')
      return this.deny('BINDING_MISMATCH');
    return this.decide(execution.definition.operation_id, false, execution);
  }

  /**
   * ADR-007 section 7: immediately before the first response byte of a safe
   * (read) operation, the durable generation must still equal the admission
   * generation; otherwise the result is discarded. Unknown or unreadable
   * state discards too. Mutations are fenced inside their own transaction
   * (admitEffectOnFence) and are not discarded after commit (review F7).
   */
  async recheckBeforeFirstByte(request: GateRequest): Promise<void> {
    const admission = request[RELEASE_AUTHORITY_ADMISSION];
    if (!admission) return;
    if (admission.manifest_digest === null) this.deny('COHORT_UNRESOLVED');
    let current: bigint;
    try {
      current = await this.store.generation(admission.target_key);
    } catch {
      this.deny('AUTHORITY_STORE_UNAVAILABLE');
    }
    if (current !== admission.generation) this.deny('FENCE_ADVANCED');
  }

  isSafeMethod(request: GateRequest): boolean {
    return SAFE_METHODS.has(String(request.method ?? '').toUpperCase());
  }

  private async decide(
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
    } = this.boot;
    const verdict = verifyBootPolicy(policy_bytes, anchor_digest, observation);
    if (!verdict.ok)
      return this.deny(verdict.findings[0] ?? 'BOOT_POLICY_INVALID');
    if (!catalogue || !target || !artifact_manifest_digest)
      return this.deny('DEPLOYMENT_IDENTITY_UNKNOWN');
    if (!operationId || !catalogue.ids.has(operationId))
      return this.deny('NOT_CATALOGUED');
    const targetKey = deploymentTargetKey(target);
    let snapshot;
    try {
      snapshot = await this.store.snapshot(targetKey);
    } catch {
      return this.deny('AUTHORITY_STORE_UNAVAILABLE');
    }
    const trust = {
      policy: verdict.policy,
      policy_digest: verdict.policy_digest,
      artifact_manifest_digest,
    };
    const trusted = trustedSelectable(snapshot.manifests, trust);
    if (!execution) {
      if (
        !trusted.some(
          (manifest) =>
            (manifest.state === 'ENABLED' || manifest.state === 'STAGED') &&
            manifest.effective_from <= snapshot.now &&
            snapshot.now < manifest.effective_to &&
            manifest.enabled_operations.includes(operationId),
        )
      )
        return this.deny('NOT_ENABLED');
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
    const cohort = await this.cohortFor(targetKey, actor, snapshot.now);
    try {
      if ((await this.store.generation(targetKey)) !== snapshot.generation)
        return this.deny('FENCE_ADVANCED');
    } catch {
      return this.deny('AUTHORITY_STORE_UNAVAILABLE');
    }
    const candidates = executionProfiles(trusted, trust, execution);
    const selection = selectProfile(
      { target_key: targetKey, cohort, now: snapshot.now },
      candidates,
    );
    if (!selection.selected) return this.deny(selection.reason);
    if (!selection.manifest.enabled_operations.includes(operationId))
      return this.deny('NOT_ENABLED');
    try {
      assertExecutionEnabled(selection.manifest, trust, execution);
    } catch {
      // A dependency, credential channel or re-verified profile refused the
      // execution: record it, never rethrow it unlabelled.
      return this.deny('NOT_ENABLED');
    }
    const bound = selection.manifest.stream_bounds?.[operationId] ?? null;
    if (rawResponse) return this.deny('RAW_RESPONSE_ADAPTER_NOT_INSTALLED');
    return {
      target_key: targetKey,
      manifest_digest: selection.manifest.manifest_digest,
      generation: snapshot.generation,
      operation_id: operationId,
      stream_bound: bound,
    };
  }

  private async cohortFor(
    targetKey: string,
    actor: NonNullable<GateRequest['user']>,
    now: Date,
  ): Promise<CohortContext> {
    const tenantId =
      typeof actor.tenant_id === 'string' ? actor.tenant_id : null;
    if (!tenantId) return { kind: 'RESOLVED', assignment: null };
    const schoolId =
      typeof actor.school_id === 'string' ? actor.school_id : null;
    try {
      const assignments = await this.store.cohortAssignments(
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
      return this.deny('AUTHORITY_STORE_UNAVAILABLE');
    }
  }

  deny(reason: string): never {
    this.logger.warn(
      `release_authority_denied_total{reason=${reason.split(':')[0]}}`,
    );
    throw releaseAuthorityUnavailable();
  }
}
