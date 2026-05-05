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

interface AuthenticatedRequestShape extends Request {
  requestId?: string;
  user?: { sub?: string; tenant_id?: string };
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
    const requestId = uuidv4();
    const start = Date.now();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.log(
            JSON.stringify({
              requestId,
              method: req.method,
              path: req.url,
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
              path: req.url,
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
