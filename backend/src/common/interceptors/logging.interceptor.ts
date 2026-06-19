import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { v4 as uuidv4 } from 'uuid';

// Omit the base `route` (typed `any`, required) so we can narrow it to an
// optional shape without TS2430 (a subtype may not make a required base
// property optional).
interface AuthenticatedRequestShape extends Omit<Request, 'route'> {
  requestId?: string;
  route?: { path?: string };
}

interface NestHttpError {
  status?: number;
  message?: string;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequestShape>();
    const res = context.switchToHttp().getResponse<Response>();
    // Honor an inbound X-Request-Id for end-to-end trace propagation; mint a
    // fresh UUID only when the caller did not supply one.
    const inboundId = req.headers['x-request-id'];
    const requestId =
      (typeof inboundId === 'string' && inboundId.trim() !== ''
        ? inboundId
        : Array.isArray(inboundId)
          ? inboundId[0]
          : undefined) ?? uuidv4();
    const start = Date.now();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    // Log only the route template / pathname — never req.url, which carries the
    // query string (SSE ?token=<JWT>, ?studentId=, search terms) into logs.
    const path = req.route?.path ?? req.path;

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.log(
            JSON.stringify({
              requestId,
              method: req.method,
              path,
              statusCode: res.statusCode,
              duration: Date.now() - start,
              tenantId: req.user?.tenant_id,
              userId: req.user?.sub,
              ip: req.ip,
            }),
          );
        },
        error: (err: NestHttpError) => {
          this.logger.error(
            JSON.stringify({
              requestId,
              method: req.method,
              path,
              statusCode: err.status ?? 500,
              duration: Date.now() - start,
              tenantId: req.user?.tenant_id,
              userId: req.user?.sub,
              error: err.message,
              ip: req.ip,
            }),
          );
        },
      }),
    );
  }
}
