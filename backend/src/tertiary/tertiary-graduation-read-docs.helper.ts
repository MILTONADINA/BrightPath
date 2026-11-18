import { applyDecorators, type Type } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import type { TertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { rolesForAnyTertiaryCapability } from './tertiary-graduation-read.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';

/**
 * One staff read: granted only to holders of a capability that already
 * operates on that resource (no new capability; deny-by-default while
 * OWNER-GRANT-001 is undecided), staff-throttled, keyset-paged, and the
 * opaque TERTIARY.RESOURCE.NOT_FOUND for a school or resource out of scope.
 */
export function ApiGraduationReadOk(
  summary: string,
  page: Type<unknown>,
  ...capabilities: TertiaryCapability[]
) {
  return applyDecorators(
    Roles(...rolesForAnyTertiaryCapability(...capabilities)),
    Throttle(TERTIARY_STAFF_THROTTLE),
    ApiOperation({ summary: `${summary} (keyset, default 25, limit <= 100)` }),
    ApiOkResponse({ type: page }),
    ApiNotFoundResponse({
      description: 'TERTIARY.RESOURCE.NOT_FOUND (opaque scope)',
    }),
  );
}
