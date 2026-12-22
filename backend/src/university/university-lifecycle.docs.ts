import { applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiResponse } from '@nestjs/swagger';
import { UniversityLifecycleView } from './dto/university-lifecycle.dto';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';

/** These append/replay routes return 200, never a second 201 success shape. */
export function ApiUniversityLifecycleSuccess(
  description: string,
  type: new () => object = UniversityLifecycleView,
) {
  return applyDecorators(
    ProjectResponseOnto(type),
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

/** A read bound to its response projection; the interceptor reads it per handler. */
export function ApiUniversityRead(
  type: new () => object,
  description: string,
  ...statuses: (403 | 404 | 409 | 422)[]
) {
  return applyDecorators(
    ProjectResponseOnto(type),
    ApiTertiaryReadOk(type, description, ...statuses),
  );
}
