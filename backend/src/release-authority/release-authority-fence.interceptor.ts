import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { mergeMap, type Observable } from 'rxjs';
import { ReleaseAuthorityGate } from './release-authority-gate.service';

/**
 * ADR-007 section 7 / RELEASE-AUTH-AC-007 (local): after the handler has run
 * its scoped work and before the response is serialized, a gate-admitted
 * request rechecks the durable fence; a newer generation discards the result
 * with the registered refusal. Requests the gate did not admit (probes, dev
 * and test runtimes) carry no admission record and pass unchanged.
 * Streaming/ranged chunk rechecks are separate and not implemented here.
 */
@Injectable()
export class ReleaseAuthorityFenceInterceptor implements NestInterceptor {
  constructor(private readonly gate: ReleaseAuthorityGate) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest();
    return next.handle().pipe(
      mergeMap(async (value: unknown) => {
        await this.gate.recheckBeforeFirstByte(request);
        return value;
      }),
    );
  }
}
