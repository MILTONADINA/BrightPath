import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { SSE_METADATA } from '@nestjs/common/constants';
import { catchError, from, mergeMap, type Observable, throwError } from 'rxjs';
import { RequestTelemetryRecorder } from './request-telemetry.recorder';

interface TelemetryRequest {
  method: string;
  tenantId?: string;
  user?: { tenant_id?: string | null };
  route?: { path?: unknown };
}

/** AC-J056-1: records signed-in tenant requests that reach a handler. */
@Injectable()
export class RequestTelemetryInterceptor implements NestInterceptor {
  constructor(private readonly recorder: RequestTelemetryRecorder) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (
      context.getType() !== 'http' ||
      // A stream emits many values; it has no one latency.
      Reflect.getMetadata(SSE_METADATA, context.getHandler())
    )
      return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<TelemetryRequest>();
    const tenantId = request.tenantId ?? request.user?.tenant_id;
    const route = request.route?.path;
    if (!tenantId || typeof route !== 'string') return next.handle();
    const started = Date.now();
    const record = (status: number) =>
      this.recorder.record({
        tenantId,
        method: request.method,
        route,
        status,
        latencyMs: Date.now() - started,
        at: new Date(),
      });
    // Awaited, not fire-and-forget: a serverless instance may be frozen once
    // the response is sent.
    return next.handle().pipe(
      mergeMap(async (value: unknown) => {
        await record(http.getResponse<{ statusCode: number }>().statusCode);
        return value;
      }),
      catchError((error: unknown) =>
        from(
          record(error instanceof HttpException ? error.getStatus() : 500),
        ).pipe(mergeMap(() => throwError(() => error))),
      ),
    );
  }
}
