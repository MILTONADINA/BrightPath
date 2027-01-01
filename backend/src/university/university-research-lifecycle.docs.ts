import { applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiResponse } from '@nestjs/swagger';
import { UniversityLifecycleView } from './dto/university-research-lifecycle.dto';

/** These append/replay routes return 200, never a second 201 success shape. */
export function ApiUniversityLifecycleSuccess(
  description: string,
  type: new () => object = UniversityLifecycleView,
) {
  return applyDecorators(
    ApiHeader({
      name: 'Idempotency-Key',
      required: false,
      description:
        'Optional transport retry key; the durable replay is bound to intent_id.',
    }),
    ApiOkResponse({ type, description }),
    ApiResponse({ status: 400, description: 'Invalid lifecycle input' }),
    ApiResponse({
      status: 403,
      description: 'School grant or independent named approver required',
    }),
    ApiResponse({
      status: 404,
      description: 'Operation not catalogued or not admitted',
    }),
    ApiResponse({ status: 409, description: 'Version or intent conflict' }),
    ApiResponse({ status: 422, description: 'Policy or evidence unavailable' }),
  );
}
