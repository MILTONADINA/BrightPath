import { applyDecorators } from '@nestjs/common';
import { ApiParam, ApiResponse } from '@nestjs/swagger';

/**
 * Document path parameters that a `ParseUUIDPipe` guards: `format: uuid` for
 * each, and the 400 the pipe answers with. Adding any explicit response makes
 * Swagger drop its default success entry, so a route with no other success
 * declaration passes `success` (a status, or status and description) to keep one.
 */
export function ApiUuidParams(
  names: readonly string[],
  success?: number | { status: number; description: string },
) {
  return applyDecorators(
    ...names.map((name) => ApiParam({ name, format: 'uuid' })),
    ApiResponse({
      status: 400,
      description: `Invalid ${names.join(' or ')} (must be a UUID)`,
    }),
    ...(success === undefined
      ? []
      : [
          ApiResponse(
            typeof success === 'number'
              ? { status: success, description: 'Success' }
              : success,
          ),
        ]),
  );
}
