import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Optional,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { poolSaturationOutcome } from '../common/filters/pool-saturation.helper';
import { SentryService } from '../common/monitoring/sentry.service';
import {
  isLoggedPreprincipalRefusal,
  preprincipalUnavailable,
  type PreprincipalUnavailableCause,
} from '../common/guards/preprincipal-unavailable.helper';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';

/** The refusal to answer for `raw`, or null when `raw` is not an unavailability. */
function refusalFor(raw: unknown, request: Request): HttpException | null {
  if (isLoggedPreprincipalRefusal(raw)) return raw as HttpException;
  if (poolSaturationOutcome(raw, request) === 'shed')
    return preprincipalUnavailable('pool_saturated');
  if (!(raw instanceof HttpException)) return null;
  if (raw.getStatus() !== 503) return null;
  const body: unknown = raw.getResponse();
  const code =
    typeof body === 'object' && body !== null && 'code' in body
      ? String(body.code)
      : undefined;
  const cause: PreprincipalUnavailableCause =
    code === 'RELEASE_AUTHORITY_UNAVAILABLE'
      ? 'release_authority_unavailable'
      : 'dependency_unavailable';
  return preprincipalUnavailable(
    cause,
    cause === 'dependency_unavailable' ? code : undefined,
  );
}

/**
 * Route-level net of sign-in, refresh and logout: whatever 503 a guard, the
 * handler or a dependency raised, the caller sees the one registered refusal
 * (ADR-007 AC-006). Headers set earlier by the intake gate are withdrawn so a
 * refusal raised after the gate matches one raised before it. Every other
 * error goes to the shipped global filter unchanged.
 */
@Catch()
export class BffPreprincipalUnavailableFilter implements ExceptionFilter {
  private readonly shipped: HttpExceptionFilter;

  constructor(@Optional() sentry?: SentryService) {
    this.shipped = new HttpExceptionFilter(sentry);
  }

  catch(raw: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const refusal = refusalFor(raw, http.getRequest<Request>());
    if (!refusal) return this.shipped.catch(raw, host);
    const response = http.getResponse<Response>();
    for (const name of Object.keys(BFF_PRIVATE_HEADERS))
      response.removeHeader(name);
    this.shipped.catch(refusal, host);
  }
}
