import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiHeader, ApiResponse } from '@nestjs/swagger';
import {
  AssetJourneyOperation,
  type AssetJourneyOperation as OperationId,
} from './asj-admission.guard';
import { AssetJourneySecondFactorInterceptor } from './asj-second-factor';

/**
 * Provisional per-principal limits (SECURITY_SPEC 1.2; LB-34 calibrates):
 * stage mutations 20/min, scan batches 30/min, reports 10/min, on the shared
 * fail-closed PostgresThrottlerStorage.
 */
export const STAGE_MUTATION_LIMIT = { long: { limit: 20, ttl: 60_000 } };
export const SCAN_BATCH_LIMIT = { long: { limit: 30, ttl: 60_000 } };
export const REPORT_LIMIT = { long: { limit: 10, ttl: 60_000 } };

const DISABLED_RESPONSE = ApiResponse({
  status: 404,
  description:
    'RELEASE.OPERATION.DISABLED: not admitted by the active release profile',
});

/** Effectful journey stage: operation id, idempotency header, throttle. */
export function AssetJourneyMutation(
  operation: OperationId,
  limit = STAGE_MUTATION_LIMIT,
) {
  return applyDecorators(
    AssetJourneyOperation(operation),
    UseInterceptors(AssetJourneySecondFactorInterceptor),
    Throttle(limit),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description:
        'Durable idempotency key; the body intent_id is the stable intent',
    }),
    ApiResponse({
      status: 409,
      description: 'Stale custody or intent conflict',
    }),
    ApiResponse({ status: 429, description: 'Rate limited (Retry-After)' }),
    DISABLED_RESPONSE,
  );
}

/** Read-only journey report or list. */
export function AssetJourneyRead(operation: OperationId, limit = REPORT_LIMIT) {
  return applyDecorators(
    AssetJourneyOperation(operation),
    UseInterceptors(AssetJourneySecondFactorInterceptor),
    Throttle(limit),
    DISABLED_RESPONSE,
  );
}
