/**
 * Feature 83: shared Swagger and route decorators for the rights-case
 * controllers (extracted to keep each controller under its god-file cap).
 * Composition only: the decorators applied are exactly the ones the routes
 * carried inline before.
 */
import { HttpCode, applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import {
  PrivacyRightsCapability,
  privacyGrants,
} from '../common/capabilities/privacy-rights.capabilities';

export const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description:
    'Required on every mutation; same key with a different payload is 409',
};

export const VERSION_CONFLICT_DESCRIPTION =
  'RIGHTS.CASE.VERSION_STALE or RIGHTS.CASE.TRANSITION_INVALID';

/**
 * A 200-returning, Idempotency-Key-carrying case transition gated by one
 * feature-83 capability (deny by default while its grant list is empty).
 */
export function RightsCaseTransition(
  capability: PrivacyRightsCapability,
  summary: string,
  conflictDescription: string | null = VERSION_CONFLICT_DESCRIPTION,
) {
  const decorators: Array<MethodDecorator | ClassDecorator> = [
    HttpCode(200),
    Roles(...privacyGrants(capability)),
    ApiHeader(IDEMPOTENCY_HEADER),
    ApiOperation({ summary }),
    ApiResponse({ status: 200, description: 'Updated case' }),
  ];
  if (conflictDescription) {
    decorators.push(
      ApiResponse({ status: 409, description: conflictDescription }),
    );
  }
  return applyDecorators(...decorators);
}
