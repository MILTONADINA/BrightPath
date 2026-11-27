import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LocalePolicyAdmissionGuard,
  LocalePolicyOperation,
} from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import type { LocalePolicyOperationId } from './locale-policy-operations.catalogue';

/** Documents the optional Idempotency-Key header, which must equal intent_id. */
export const LocalePolicyIntentHeader = () =>
  ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Equals intent_id',
  });

/** Swagger 404 shared by every feature-24 route: disabled and unknown look alike. */
export const LocalePolicyNotFoundDoc = () =>
  ApiNotFoundResponse({
    description:
      'RELEASE.OPERATION.DISABLED, or unknown/foreign/sibling-school record (identical body)',
  });

/**
 * Class-level stack for school-scoped feature-24 controllers. Order matters:
 * admission first (a disabled operation is a 404 before authentication), then
 * authentication, then the deny-by-default capability guard.
 */
export const LocalePolicySchoolRoutes = () =>
  applyDecorators(
    ApiTags('Locale Policy'),
    ApiBearerAuth('supabase-jwt'),
    ApiForbiddenResponse({ description: 'Capability missing for this school' }),
    LocalePolicyNotFoundDoc(),
    UseGuards(
      LocalePolicyAdmissionGuard,
      SupabaseGuard,
      LocalePolicyCapabilityGuard,
    ),
  );

/** A ZERO_OR_ONE mutation: operation id, write throttle, intent header, summary. */
export const LocalePolicyWrite = (
  operation: LocalePolicyOperationId,
  summary: string,
) =>
  applyDecorators(
    LocalePolicyOperation(operation),
    Throttle({ long: { limit: 30, ttl: 60_000 } }),
    LocalePolicyIntentHeader(),
    ApiOperation({ summary }),
  );

/** A NONE-idempotency read: operation id and summary. */
export const LocalePolicyRead = (
  operation: LocalePolicyOperationId,
  summary: string,
) =>
  applyDecorators(LocalePolicyOperation(operation), ApiOperation({ summary }));
