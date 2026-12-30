import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  Optional,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SentryService } from '../common/monitoring/sentry.service';
import { routeTemplateOf } from '../common/route-template.helper';
import { redactBoardingValue } from './boarding-redaction.helper';
import { logBoardingRefusal } from './boarding-refusal-log.helper';

/**
 * FR-013: wraps the shared error envelope for boarding routes. The shared
 * filter builds the body; this filter passes it through redactBoardingValue
 * before it leaves the process, so a domain detail that names welfare, health,
 * conduct or recipient contact data never reaches the client.
 */
@Catch()
export class BoardingRedactingExceptionFilter implements ExceptionFilter {
  private readonly inner: HttpExceptionFilter;

  constructor(@Optional() sentryService?: SentryService) {
    this.inner = new HttpExceptionFilter(sentryService);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    // FR-013: every boarding denial (guard, pipe, service) is logged here, once,
    // with status, code and the route template only.
    logBoardingRefusal(
      `${request.method} ${routeTemplateOf(request) ?? 'unmatched'}`,
      exception,
    );
    const redacting = redactingResponse(response);
    this.inner.catch(exception, {
      ...host,
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => redacting,
        getNext: () => ctx.getNext(),
      }),
    } as ArgumentsHost);
  }
}

function redactingResponse(response: Response): Response {
  const proxy: Response = new Proxy(response, {
    get(target, prop) {
      if (prop === 'status') {
        return (code: number) => {
          target.status(code);
          return proxy;
        };
      }
      if (prop === 'json') {
        return (body: unknown) => target.json(redactBoardingValue(body));
      }
      const value: unknown = Reflect.get(target, prop, target);
      return typeof value === 'function'
        ? (value as (...args: unknown[]) => unknown).bind(target)
        : value;
    },
  });
  return proxy;
}
