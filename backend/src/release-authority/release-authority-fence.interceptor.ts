import {
  Injectable,
  StreamableFile,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { catchError, concatMap, defer, from, throwError, type Observable } from 'rxjs';
import { RELEASE_AUTHORITY_ADMISSION, usesRawResponse, type ReleaseAuthorityAdmission } from './release-authority-gate.helper';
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
 *  - raw output and streams without measured interval evidence remain denied;
 *  - encoded non-streamed output requires the operation's declared byte bound.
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
      concatMap(() => {
        if (request[RELEASE_AUTHORITY_ADMISSION] && usesRawResponse(context.getClass(), context.getHandler())) {
          this.gate.deny('RAW_RESPONSE_UNFENCED');
        }
        return next.handle();
      }),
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
    if (value instanceof StreamableFile) {
      // The admitted schema has no measured check interval. Never infer one
      // from a byte count (ADR-007 section 7).
      value.getStream().destroy();
      this.gate.deny('STREAM_INTERVAL_UNDECLARED');
    }
    const bound = admission.stream_bound;
    if (!bound || !Number.isSafeInteger(bound.max_bytes) || bound.max_bytes <= 0) {
      this.gate.deny('RESPONSE_UNBOUNDED');
    }
    // Freeze the exact JSON encoding before the last durable check. Returning a
    // Buffer prevents a second toJSON/getter invocation after that check.
    const encoded = Buffer.isBuffer(value) ? Buffer.from(value) :
      Buffer.from(typeof value === 'string' ? value : JSON.stringify(value) ?? '');
    if (encoded.length > bound.max_bytes) this.gate.deny('RESPONSE_BOUND_EXCEEDED');
    if (this.gate.isSafeMethod(request)) await this.gate.recheckBeforeFirstByte(request);
    return new StreamableFile(encoded, {
      type: typeof value === 'string' ? 'text/html; charset=utf-8' :
        Buffer.isBuffer(value) ? 'application/octet-stream' : 'application/json; charset=utf-8',
      length: encoded.length,
    });
  }
}
