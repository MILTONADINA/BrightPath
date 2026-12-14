import {
  Injectable,
  Optional,
  StreamableFile,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import {
  catchError,
  concatMap,
  defer,
  from,
  throwError,
  lastValueFrom,
  type Observable,
} from 'rxjs';
import {
  RELEASE_AUTHORITY_ADMISSION,
  type ReleaseAuthorityAdmission,
} from './release-authority-gate.helper';
import {
  assertDeclaredBound,
  discardStagedCookies,
  guardPassthroughResponse,
  responseOwnership,
  responseStarted,
  type PassthroughGuard,
} from './release-authority-response-ownership.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ScheduledControlPlaneService } from './scheduled-control-plane.service';
import {
  scheduledJobForContext,
  scheduledOperationDisabled,
} from './scheduled-control-plane-admission.helper';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

/**
 * ADR-007 section 7 / RELEASE-AUTH-AC-007 (local), review F7/F8:
 *  - before the handler (after every guard, so after authentication) a
 *    pending cohort admission is decided with the actor's durable cohort;
 *  - each emitted value is processed in order (concatMap, never reordered)
 *    and, for safe methods, the durable fence is rechecked before the first
 *    byte; a newer generation discards the result;
 *  - a thrown error after the handler started is rechecked too, so an error
 *    body never escapes a fence that advanced; a stage-two refusal happens
 *    before the handler starts, already recorded its own reason and is
 *    rethrown as-is (rechecking its provisional admission would only relabel
 *    it COHORT_UNRESOLVED);
 *  - raw output and streams without measured interval evidence remain denied;
 *  - encoded non-streamed output requires the operation's declared byte bound.
 * Mutations are fenced inside their own transaction (admitEffectOnFence).
 * Requests the gate did not admit (probes, dev and test runtimes) pass.
 */
@Injectable()
export class ReleaseAuthorityFenceInterceptor implements NestInterceptor {
  constructor(
    private readonly gate: ReleaseAuthorityGate,
    @Optional() private readonly scheduled?: ScheduledControlPlaneService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const job = scheduledJobForContext(context);
    const scheduled = this.scheduled;
    if (job && isReleaseRestrictedRuntime(process.env)) {
      if (!scheduled) return scheduledOperationDisabled();
      return defer(() =>
        scheduled.run(job, () => lastValueFrom(next.handle()), context),
      );
    }
    const request = context
      .switchToHttp()
      .getRequest<Record<string, unknown>>();
    // One flag per subscription: stage two is the authoritative admission, so
    // only an error thrown after the handler starts is a handler error.
    return defer(() => {
      let handlerStarted = false;
      let guard: PassthroughGuard | undefined;
      const lift = () => guard?.lift();
      return from(this.gate.completeAdmission(context)).pipe(
        concatMap(() => {
          const ownership = responseOwnership(
            context.getClass(),
            context.getHandler(),
          );
          const admission = request[RELEASE_AUTHORITY_ADMISSION] as
            ReleaseAuthorityAdmission | undefined;
          if (admission && ownership === 'HANDLER_OWNED') {
            this.gate.deny('RAW_RESPONSE_UNFENCED');
          }
          if (admission && ownership === 'PASSTHROUGH') {
            // The handler runs before any bound check in release(); a
            // passthrough operation without a declared bound must not run.
            assertDeclaredBound(admission, (r) => this.gate.deny(r));
            guard = guardPassthroughResponse(
              context.switchToHttp().getResponse<unknown>(),
              () => this.gate.deny('RAW_RESPONSE_UNFENCED'),
            );
          }
          handlerStarted = true;
          return next.handle();
        }),
        concatMap(async (value: unknown) => {
          // Serialization can invoke application getters/toJSON. Keep the
          // pre-first-byte guard installed through encoding and the fence.
          const released = await this.release(request, value);
          if (
            guard &&
            (guard.violated() ||
              responseStarted(context.switchToHttp().getResponse<unknown>()))
          )
            this.gate.deny('RAW_RESPONSE_UNFENCED');
          lift();
          return released;
        }),
        catchError((error: unknown) => {
          lift();
          // #909 review P2: a refused passthrough response (bound, fence
          // recheck or handler error) never delivers the staged session cookie.
          if (guard)
            discardStagedCookies(context.switchToHttp().getResponse<unknown>());
          return handlerStarted
            ? this.recheckThenRethrow(request, error)
            : throwError(() => error);
        }),
      );
    });
  }

  /** A handler error never escapes a fence that advanced; otherwise it stands. */
  private recheckThenRethrow(
    request: Record<string, unknown>,
    error: unknown,
  ): Observable<never> {
    return defer(() => from(this.recheck(request))).pipe(
      concatMap(() => throwError(() => error)),
    );
  }

  private async recheck(request: Record<string, unknown>): Promise<void> {
    if (request[RELEASE_AUTHORITY_ADMISSION])
      await this.gate.recheckBeforeFirstByte(request);
  }

  private async release(
    request: Record<string, unknown>,
    value: unknown,
  ): Promise<unknown> {
    const admission = request[RELEASE_AUTHORITY_ADMISSION] as
      ReleaseAuthorityAdmission | undefined;
    if (!admission) return value;
    if (value instanceof StreamableFile) {
      // The admitted schema has no measured check interval. Never infer one
      // from a byte count (ADR-007 section 7).
      value.getStream().destroy();
      this.gate.deny('STREAM_INTERVAL_UNDECLARED');
    }
    const bound = assertDeclaredBound(admission, (r) => this.gate.deny(r));
    // Freeze the exact JSON encoding before the last durable check. Returning a
    // Buffer prevents a second toJSON/getter invocation after that check.
    const encoded = Buffer.isBuffer(value)
      ? Buffer.from(value)
      : Buffer.from(
          typeof value === 'string' ? value : (JSON.stringify(value) ?? ''),
        );
    if (encoded.length > bound.max_bytes)
      this.gate.deny('RESPONSE_BOUND_EXCEEDED');
    if (this.gate.isSafeMethod(request))
      await this.gate.recheckBeforeFirstByte(request);
    return new StreamableFile(encoded, {
      type:
        typeof value === 'string'
          ? 'text/html; charset=utf-8'
          : Buffer.isBuffer(value)
            ? 'application/octet-stream'
            : 'application/json; charset=utf-8',
      length: encoded.length,
    });
  }
}
