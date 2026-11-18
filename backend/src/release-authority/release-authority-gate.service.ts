import {
  Inject,
  Injectable,
  Logger,
  type ExecutionContext,
} from '@nestjs/common';
import type { ReleaseOperationAdmitter } from '../common/decorators/release-operation.decorator';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import { resolveCohort, selectProfile, type CohortContext } from './profile-selector.helper';
import { trustedSelectable } from './release-authority-trust.helper';
import {
  RELEASE_AUTHORITY_ADMISSION,
  RELEASE_AUTHORITY_BOOT,
  catalogueOperationIdForRoute,
  usesRawResponse,
  type ReleaseAuthorityAdmission,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey } from './release-authority.types';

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
 * (review F3); and that manifest enables the operation. A handler that owns
 * the raw response is admitted only with a declared stream bound (F7). When a
 * staged cohort manifest exists, the cohort is resolved after authentication
 * (F8) by `completeAdmission`. Durable state is read on every call (no
 * positive cache), timed by the database clock. Every refusal is the single
 * registered RELEASE_AUTHORITY_UNAVAILABLE response and logs only a reason
 * code (CLAUDE.md rule 8).
 */
@Injectable()
export class ReleaseAuthorityGate implements ReleaseOperationAdmitter {
  private readonly logger = new Logger(ReleaseAuthorityGate.name);

  constructor(
    private readonly store: ReleaseAuthorityStore,
    @Inject(RELEASE_AUTHORITY_BOOT) private readonly boot: ReleaseAuthorityBootSource,
  ) {}

  async admitRestricted(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return this.deny('NON_HTTP_TRANSPORT');
    const request = context.switchToHttp().getRequest<GateRequest>();
    const operationId = catalogueOperationIdForRoute(request.method, request.route?.path);
    const rawResponse = usesRawResponse(context.getClass(), context.getHandler());
    const outcome = await this.decide(operationId, rawResponse, null);
    request[RELEASE_AUTHORITY_ADMISSION] = outcome;
    return true;
  }

  /**
   * Review F8: called by the fence interceptor after every guard (so after
   * authentication) and before the handler. A pending admission is decided
   * from a fresh snapshot with the actor's durable cohort; an unauthenticated
   * caller has no assignment and is served by the ENABLED baseline only.
   */
  async completeAdmission(context: ExecutionContext): Promise<void> {
    const request = context.switchToHttp().getRequest<GateRequest>();
    const admission = request[RELEASE_AUTHORITY_ADMISSION];
    if (!admission || admission.manifest_digest !== null) return;
    const rawResponse = usesRawResponse(context.getClass(), context.getHandler());
    request[RELEASE_AUTHORITY_ADMISSION] = await this.decide(admission.operation_id, rawResponse, request.user ?? {});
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
    actor: NonNullable<GateRequest['user']> | null,
  ): Promise<ReleaseAuthorityAdmission> {
    const { policy_bytes, anchor_digest, observation, catalogue, target, artifact_manifest_digest } = this.boot;
    const verdict = verifyBootPolicy(policy_bytes, anchor_digest, observation);
    if (!verdict.ok) return this.deny(verdict.findings[0] ?? 'BOOT_POLICY_INVALID');
    if (!catalogue || !target || !artifact_manifest_digest) return this.deny('DEPLOYMENT_IDENTITY_UNKNOWN');
    if (!operationId || !catalogue.ids.has(operationId)) return this.deny('NOT_CATALOGUED');
    const targetKey = deploymentTargetKey(target);
    let snapshot;
    try {
      snapshot = await this.store.snapshot(targetKey);
    } catch {
      return this.deny('AUTHORITY_STORE_UNAVAILABLE');
    }
    const trusted = trustedSelectable(snapshot.manifests, {
      policy: verdict.policy,
      policy_digest: verdict.policy_digest,
      artifact_manifest_digest,
    });
    const cohort: CohortContext = actor === null
      ? { kind: 'UNRESOLVED' }
      : await this.cohortFor(targetKey, actor, snapshot.now);
    const selection = selectProfile({ target_key: targetKey, cohort, now: snapshot.now }, trusted);
    if (!selection.selected && selection.reason === 'COHORT_UNRESOLVED') {
      return { target_key: targetKey, manifest_digest: null, generation: snapshot.generation, operation_id: operationId, stream_bound: null };
    }
    if (!selection.selected) return this.deny(selection.reason);
    if (!selection.manifest.enabled_operations.includes(operationId)) return this.deny('NOT_ENABLED');
    const bound = selection.manifest.stream_bounds?.[operationId] ?? null;
    if (rawResponse && !bound) return this.deny('RAW_RESPONSE_UNBOUNDED');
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
    const tenantId = typeof actor.tenant_id === 'string' ? actor.tenant_id : null;
    if (!tenantId) return { kind: 'RESOLVED', assignment: null };
    const schoolId = typeof actor.school_id === 'string' ? actor.school_id : null;
    try {
      const assignments = await this.store.cohortAssignments(targetKey, tenantId, schoolId);
      return resolveCohort(assignments, { tenant_id: tenantId, school_id: schoolId }, now);
    } catch {
      return this.deny('AUTHORITY_STORE_UNAVAILABLE');
    }
  }

  deny(reason: string): never {
    this.logger.warn(`release_authority_denied_total{reason=${reason.split(':')[0]}}`);
    throw releaseAuthorityUnavailable();
  }
}
