import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

const DESCRIPTIONS = {
  400: 'VALIDATION.FIELD_INVALID: the value is outside the approved policy or the request is incomplete',
  404: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND: not found in the caller’s school scope',
  409: 'TERTIARY_ATTENDANCE.STATE.CONFLICT: the record is no longer in the state this change needs',
} as const;

/**
 * Documents typed refusals a tertiary attendance handler's own path can send
 * (attendance-12). Success statuses stay declared on the handler.
 */
export const ApiTertiaryRefusals = (
  ...statuses: Array<keyof typeof DESCRIPTIONS>
) =>
  applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({ status, description: DESCRIPTIONS[status] }),
    ),
  );
