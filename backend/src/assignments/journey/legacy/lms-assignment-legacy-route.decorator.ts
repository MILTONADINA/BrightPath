import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { LmsJourneyOperation } from '../lms-assignment-journey.operations';
import {
  LmsJourneyAdmissionGuard,
  LmsJourneyOperationRoute,
} from '../lms-assignment-journey-admission.guard';

export interface LmsLegacyCutoverRouteOptions {
  operation: LmsJourneyOperation;
  summary: string;
  /** The journey route that replaces this one, named in the deprecation notice. */
  replacement: string;
  /** Effectful routes declare the durable Idempotency-Key header (SECURITY_SPEC 1.5). */
  idempotent?: boolean;
}

/**
 * Feature 64 Rollout: "Legacy routes stay denied ... until then". Every legacy write route
 * that the journey replaces is admitted only by LmsJourneyAdmissionGuard for its catalogued
 * operation, so with no signed release profile it answers the registered
 * `404 RELEASE.OPERATION.DISABLED` before any domain read, and it is deprecated in OpenAPI.
 */
export function LmsLegacyCutoverRoute(options: LmsLegacyCutoverRouteOptions) {
  const decorators = [
    UseGuards(LmsJourneyAdmissionGuard),
    LmsJourneyOperationRoute(options.operation),
    ApiOperation({
      summary: options.summary,
      deprecated: true,
      description: `Deprecated legacy route; use ${options.replacement}. Denied unless the active release profile admits ${options.operation}.`,
    }),
    ApiResponse({ status: 404, description: 'Not found or RELEASE.OPERATION.DISABLED' }),
  ];
  if (options.idempotent) {
    decorators.push(
      ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Durable idempotency key' }),
    );
  }
  return applyDecorators(...decorators);
}
