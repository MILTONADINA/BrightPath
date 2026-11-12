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
import {
  outcomeSignal,
  redactLogMessage,
} from './logging-outcome-redaction.helper';
import { validateHeaderValue } from '../security-content/context-encoders.helper';

const REQUEST_ID_SHAPE = /^[A-Za-z0-9._:-]{1,128}$/;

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
    // Feature 79 FR-007 (header context): the inbound id is echoed into a
    // response header and logs, so it must pass the header-value validator and
    // a bounded token shape; anything else is replaced, never repaired.
    const inboundId = req.headers['x-request-id'];
    const candidate = Array.isArray(inboundId) ? inboundId[0] : inboundId;
    const requestId =
      typeof candidate === 'string' &&
      validateHeaderValue(candidate).ok &&
      REQUEST_ID_SHAPE.test(candidate)
        ? candidate
        : uuidv4();
    const start = Date.now();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    // Log only the route template / pathname — never req.url, which may carry
    // signed URLs, search terms, or other sensitive query values into logs.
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
              // Feature 40 FR-014: a server outcome, never a user-success
              // claim; no payload or field value is ever logged.
              ...outcomeSignal(res.statusCode),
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
              // Feature 40 FR-014: error text is redacted (no emails, phone
              // numbers, ids, tokens, URLs or quoted values) and the outcome
              // is a typed signal.
              error: redactLogMessage(err.message),
              ip: req.ip,
              ...outcomeSignal(err.status ?? 500, err),
            }),
          );
        },
      }),
    );
  }
}
