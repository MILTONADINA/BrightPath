import {
  Inject,
  Injectable,
  Logger,
  Optional,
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
import { ControlPlanePrerequisiteAdmission } from './control-plane-prerequisite-admission.helper';
import { prerequisiteFailure } from './control-plane-boot-admission.helper';
import {
  completeHttpAdmission,
  recheckAdmissionFence,
  type GateRequest,
} from './release-authority-http-completion.helper';
import {
  decideAdmission,
  profileOpensOperation,
} from './release-authority-decision.helper';
import {
  resolveExecutionBoundary,
  type ResolvedExecution,
} from './release-authority-execution-boundary.helper';
import {
  admitScheduledIngress,
  scheduledJobForContext,
  scheduledRequestAdmitted,
  scheduledOperationDisabled,
} from './scheduled-control-plane-admission.helper';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** ADR-007 / INV-AUTHZ-043: HTTP admission uses verified boot, exact catalogue,
 * current manifest, resolved scope/channel and durable fence, without a positive
 * cache. Amendment 6 schedules instead use the new boot version's closed TCB
 * list and exact-job scheduler credential (INV-AUTHZ-156); old versions refuse.
 * Raw response, provider and byte paths still need independent adapters. */
@Injectable()
export class ReleaseAuthorityGate implements ReleaseOperationAdmitter {
  private readonly logger = new Logger(ReleaseAuthorityGate.name);

  constructor(
    private readonly store: ReleaseAuthorityStore,
    @Inject(RELEASE_AUTHORITY_BOOT)
    private readonly boot: ReleaseAuthorityBootSource,
    @Optional()
    private readonly prerequisites?: ControlPlanePrerequisiteAdmission,
  ) {}

  async admitRestricted(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return this.deny('NON_HTTP_TRANSPORT');
    if (admitScheduledIngress(this.boot, context)) return true;
    const request = context.switchToHttp().getRequest<GateRequest>();
    const operationId = catalogueOperationIdForRoute(
      request.method,
      request.route?.path,
    );
    const rawResponse = usesRawResponse(
      context.getClass(),
      context.getHandler(),
    );
    if (
      await this.prerequisites
        ?.admitRestricted(context, operationId)
        .catch((error: unknown) =>
          prerequisiteFailure(error, (r) => this.deny(r)),
        )
    )
      return true;
    const outcome = await this.decide(operationId, rawResponse, null);
    request[RELEASE_AUTHORITY_ADMISSION] = outcome;
    return true;
  }

  /** After authentication: installed resolvers, never user claims, determine
   * exact scope and channel afresh. Scheduler attestations are server-only. */
  async completeAdmission(context: ExecutionContext): Promise<void> {
    if (
      scheduledJobForContext(context) &&
      isReleaseRestrictedRuntime(process.env)
    ) {
      if (
        !admitScheduledIngress(this.boot, context) ||
        !scheduledRequestAdmitted(context)
      )
        return scheduledOperationDisabled();
      return;
    }
    const request = context.switchToHttp().getRequest<GateRequest>();
    const admission = request[RELEASE_AUTHORITY_ADMISSION];
    if (
      await this.prerequisites
        ?.completeAdmission(context)
        .catch((error: unknown) =>
          prerequisiteFailure(error, (r) => this.deny(r)),
        )
    )
      return;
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
    request[RELEASE_AUTHORITY_ADMISSION] = await completeHttpAdmission(
      this.boot,
      context,
      admission,
      (id, raw, execution) => this.decide(id, raw, execution),
      (reason) => this.deny(reason),
      this.prerequisites,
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

  /** Before a safe response's first byte, discard on an advanced/unreadable
   * fence. Mutations use admitEffectOnFence and are not discarded after commit. */
  async recheckBeforeFirstByte(request: GateRequest): Promise<void> {
    await recheckAdmissionFence(
      request[RELEASE_AUTHORITY_ADMISSION],
      this.store,
      (r) => this.deny(r),
    );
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
        control_plane_installed: this.prerequisites !== undefined,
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
