import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { payrollLogFields, redactForLog } from './payroll-privacy';

/**
 * The only log line a payroll route emits (FR-027): operation, run id,
 * outcome and correlation id. Request bodies, amounts, bank and tax values never
 * reach it, and the entry is redacted again before it is written.
 */
@Injectable()
export class PayrollLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Payroll');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{
      params?: Record<string, string>;
      headers?: Record<string, string | undefined>;
    }>();
    const write = (outcome: string) =>
      this.logger.log(
        JSON.stringify(
          redactForLog(
            payrollLogFields({
              operation: `${context.getClass().name}.${context.getHandler().name}`,
              runId: request.params?.runId ?? 'none',
              outcome,
              correlationId: request.headers?.['x-correlation-id'] ?? 'none',
            }),
          ),
        ),
      );
    return next.handle().pipe(
      tap({
        next: () => write('OK'),
        error: (err: unknown) => {
          const body = err instanceof HttpException ? err.getResponse() : null;
          const code =
            body && typeof body === 'object' && 'code' in body
              ? String((body as { code: unknown }).code)
              : 'ERROR';
          write(`REFUSED:${code}`);
        },
      }),
    );
  }
}
