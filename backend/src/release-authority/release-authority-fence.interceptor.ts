import {
  Injectable,
  StreamableFile,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { catchError, concatMap, defer, from, throwError, type Observable } from 'rxjs';
import { boundedStreamable } from './release-authority-fence.helper';
import { RELEASE_AUTHORITY_ADMISSION, type ReleaseAuthorityAdmission } from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';

/**
 * ADR-007 section 7 / RELEASE-AUTH-AC-007 (local), review F7/F8:
 *  - before the handler (after every guard, so after authentication) a
 *    pending cohort admission is decided with the actor's durable cohort;
 *  - each emitted value is processed in order (concatMap, never reordered)
 *    and, for safe methods, the durable fence is rechecked before the first
 *    byte; a newer generation discards the result;
 *  - a thrown error is rechecked too, so an error body never escapes a
 *    fence that advanced;
 *  - a StreamableFile is served only under the operation's declared bound.
 * Mutations are fenced inside their own transaction (admitEffectOnFence).
 * Requests the gate did not admit (probes, dev and test runtimes) pass.
 */
@Injectable()
export class ReleaseAuthorityFenceInterceptor implements NestInterceptor {
  constructor(private readonly gate: ReleaseAuthorityGate) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest();
    return defer(() => from(this.gate.completeAdmission(context))).pipe(
      concatMap(() => next.handle()),
      concatMap(async (value: unknown) => this.release(request, value)),
      catchError((error: unknown) =>
        defer(() => from(this.recheck(request))).pipe(concatMap(() => throwError(() => error))),
      ),
    );
  }

  private async recheck(request: Record<string, unknown>): Promise<void> {
    if (request[RELEASE_AUTHORITY_ADMISSION]) await this.gate.recheckBeforeFirstByte(request);
  }

  private async release(request: Record<string, unknown>, value: unknown): Promise<unknown> {
    const admission = request[RELEASE_AUTHORITY_ADMISSION] as ReleaseAuthorityAdmission | undefined;
    if (!admission) return value;
    if (this.gate.isSafeMethod(request)) await this.gate.recheckBeforeFirstByte(request);
    if (value instanceof StreamableFile) {
      if (!admission.stream_bound) this.gate.deny('STREAM_UNBOUNDED');
      return boundedStreamable(value, admission.stream_bound);
    }
    return value;
  }
}
