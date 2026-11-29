import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

const DESCRIPTIONS = {
  400: 'ATTENDANCE.DATE.INVALID: the attendance day is after the tenant’s own today',
  404: 'Record or class not found or access denied',
  409: 'The register is approved (official, not editable) or changed concurrently',
} as const;

/**
 * Documents the typed refusals a register write path can send. Declaring a
 * refusal makes Swagger drop its implicit success response, so callers that
 * relied on it (none today: these routes already declared a 404 or 409) keep
 * declaring their own success.
 */
export const ApiAttendanceRefusals = (
  ...statuses: Array<keyof typeof DESCRIPTIONS>
) =>
  applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({ status, description: DESCRIPTIONS[status] }),
    ),
  );
