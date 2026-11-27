import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { FinanceAdjustmentsAdmissionGuard } from './finance-adjustments-admission.guard';

/** Class-level auth, admission and common failure documentation. */
export function FinanceAdjustmentsControllerDocs() {
  return applyDecorators(
    ApiBearerAuth('supabase-jwt'),
    UseGuards(SupabaseGuard, FinanceAdjustmentsAdmissionGuard),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'FINANCE.CAPABILITY.DENIED' }),
    ApiNotFoundResponse({
      description:
        'RELEASE.OPERATION.DISABLED, or uniform not-found for out-of-scope ids',
    }),
    ApiTooManyRequestsResponse({ description: 'Rate limited' }),
  );
}

/** Mutation documentation: Idempotency-Key header plus 409/422 outcomes. */
export function FinanceAdjustmentsMutationDocs() {
  return applyDecorators(
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Durable idempotency key; bind to the body intent_id',
    }),
    ApiConflictResponse({
      description: 'Reference, headroom, state, stale-base or intent conflict',
    }),
    ApiUnprocessableEntityResponse({
      description: 'Provenance, policy or currency refusal',
    }),
  );
}
