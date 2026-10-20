import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

const DESCRIPTIONS = {
  400: 'Bad request - invalid input',
  401: 'Unauthorized',
  403: 'Forbidden - insufficient role or not your assignment',
  409: 'Conflict - submission already graded or changed concurrently',
} as const;

/** Declares the shared 4xx responses of a guarded assignments route in OpenAPI. */
export function ApiAssignmentErrors(...statuses: Array<400 | 401 | 403 | 409>) {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({ status, description: DESCRIPTIONS[status] }),
    ),
  );
}
