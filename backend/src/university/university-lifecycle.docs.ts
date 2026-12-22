import { applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiResponse } from '@nestjs/swagger';
import { UniversityLifecycleView } from './dto/university-lifecycle.dto';

/** These append/replay routes return 200, never a second 201 success shape. */
export function ApiUniversityLifecycleSuccess(description: string) {
  return applyDecorators(
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description:
        'Actor-bound durable retry key; 8-128 letters, digits, underscores or hyphens.',
    }),
    ApiOkResponse({ type: UniversityLifecycleView, description }),
    ApiResponse({ status: 400, description: 'Invalid lifecycle input' }),
    ApiResponse({
      status: 403,
      description: 'School scope or independent named approver required',
    }),
    ApiResponse({
      status: 404,
      description: 'Operation not catalogued or not admitted',
    }),
    ApiResponse({ status: 409, description: 'Version or intent conflict' }),
    ApiResponse({ status: 422, description: 'Policy or evidence unavailable' }),
  );
}
