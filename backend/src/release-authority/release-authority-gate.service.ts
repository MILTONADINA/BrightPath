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
import {
  decideAdmission,
  profileOpensOperation,
} from './release-authority-decision.helper';
import {
  resolveExecutionBoundary,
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
    ).catch(() => this.deny(EXECUTION_IDENTITY_UNRESOLVED));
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

  /** Amendment 4 point 10: admitted by more than the boot baseline (a development/test runtime gates nothing; else the ENABLED signed profile). */
  admitsBeyondBaseline(id: string, context?: ExecutionContext) {
    if (!isReleaseRestrictedRuntime(process.env)) return Promise.resolve(true);
    const asked = context && {
      handler: context.getHandler(),
      request: context.switchToHttp().getRequest<GateRequest>(),
    };
    const deps = { boot: this.boot, store: this.store };
    return profileOpensOperation(deps, id, asked);
  }

  isSafeMethod(request: GateRequest): boolean {
    return SAFE_METHODS.has(String(request.method ?? '').toUpperCase());
  }

  private decide(
    operationId: string | null,
    rawResponse: boolean,
    execution: ResolvedExecution | null,
  ): Promise<ReleaseAuthorityAdmission> {
    return decideAdmission(
      {
        boot: this.boot,
        store: this.store,
        deny: (reason) => this.deny(reason),
      },
      operationId,
      rawResponse,
      execution,
    );
  }

  deny(reason: string): never {
    this.logger.warn(
      `release_authority_denied_total{reason=${reason.split(':')[0]}}`,
    );
    throw releaseAuthorityUnavailable();
  }
}
