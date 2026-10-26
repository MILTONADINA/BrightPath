import { applyDecorators, RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { LibraryErrorResponseDto } from './dto/library-error-response.dto';
import { LibraryFinePageResponseDto } from './dto/library-fine-page-response.dto';
import { Roles } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import type { LibraryCapability } from '../common/graph-library-policy-helper';
import {
  LIBRARY_CAPABILITY_ROLES,
  LIBRARY_THROTTLE,
} from './library-organization-scope.helper';
import { SharedResourceResponseDto } from './dto/library-resource-response.dto';
import {
  LibraryReturnResponseDto,
  LibraryStatsResponseDto,
} from './dto/library-money-response.dto';

/**
 * One BPA-LIBRARY route declaration: the roles that hold the capability (or an
 * explicit coarse role gate), its per-principal rate bucket, the summary and the
 * documented success body. The service re-checks the school-scoped authority.
 */
export function LibraryRoute(
  gate: LibraryCapability | readonly AppRole[],
  summary: string,
  type: Type<unknown>,
  options: {
    bucket?: keyof typeof LIBRARY_THROTTLE | null;
    status?: 'created' | 'ok';
    /** The route has a `:id` path parameter: a record uuid. */
    idParam?: boolean;
    /** The route can answer 410 (a lapsed hold / licence): only these document it. */
    gone?: boolean;
  } = {},
): MethodDecorator {
  const roles =
    typeof gate === 'string' ? LIBRARY_CAPABILITY_ROLES[gate] : gate;
  const bucket = options.bucket === undefined ? 'DESK' : options.bucket;
  return applyDecorators(
    Roles(...roles),
    ...(bucket ? [Throttle(LIBRARY_THROTTLE[bucket])] : []),
    ...(options.idParam ? [ApiParam({ name: 'id', format: 'uuid' })] : []),
    LibraryOperation(summary, type, options.status),
    ...(options.gone
      ? [
          ApiGoneResponse({
            description:
              'The reservation, hold or licence has lapsed and can no longer be used',
            type: LibraryErrorResponseDto,
          }),
        ]
      : []),
  );
}

/** Summary plus the documented success body of a BPA-LIBRARY operation. */
export function LibraryOperation(
  summary: string,
  type: Type<unknown>,
  status: 'created' | 'ok' = 'created',
): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary }),
    status === 'created'
      ? ApiCreatedResponse({ type })
      : ApiOkResponse({ type }),
  );
}

/** Create a shared resource; documents the tenant-wide 403 for a school-scoped caller. */
export function LibrarySharedResourceCreate(): MethodDecorator {
  return applyDecorators(
    LibraryOperation('Create a shared resource', SharedResourceResponseDto),
    ApiForbiddenResponse({
      description:
        'No authority for this operation in the school; also returned when a school-scoped caller omits organization_id, because only a tenant-wide role may create a tenant-wide resource',
      type: LibraryErrorResponseDto,
    }),
  );
}

/** The shared-resource 404: documented with the same error body as the class-level refusal. */
export function LibraryResourceNotFound(): MethodDecorator {
  return ApiNotFoundResponse({
    description: 'Shared resource not found',
    type: LibraryErrorResponseDto,
  });
}

export function LibraryReturnResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Return a borrowed book' }),
    ApiCreatedResponse({ type: LibraryReturnResponseDto }),
  );
}

export function LibraryFineListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List library fines with optional filters' }),
    ApiOkResponse({ type: LibraryFinePageResponseDto }),
  );
}

export function LibraryStatsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get library statistics' }),
    ApiOkResponse({ type: LibraryStatsResponseDto }),
  );
}

/**
 * Class-level tag, bearer auth plus the refusals every BPA-LIBRARY route can answer: invalid
 * input, no session, no authority in the school, an id outside the caller's
 * scope, the per-principal rate limit, and the 503 of the circulation-mode
 * guard or a pending migration. A state conflict (stale version, duplicate,
 * open dependants) can only answer a write, so the 409 is attached to every
 * non-GET route of the class and never to a read; the 422 rule refusals are write-only the same way. The 410 lapsed-hold
 * refusal is documented only on the handlers that can throw it (`gone` option
 * of `LibraryRoute`).
 */
export function LibraryApi(): ClassDecorator {
  const type = LibraryErrorResponseDto;
  const shared = applyDecorators(
    ApiTags('Library'),
    ApiBearerAuth('supabase-jwt'),
    ApiBadRequestResponse({ description: 'Invalid request', type }),
    ApiUnauthorizedResponse({ description: 'No valid session', type }),
    ApiForbiddenResponse({
      description: 'No authority for this operation in the school',
      type,
    }),
    ApiNotFoundResponse({
      description: 'Not found, or outside the caller tenant and school',
      type,
    }),
    ApiTooManyRequestsResponse({ description: 'Rate limit exceeded', type }),
    ApiServiceUnavailableResponse({
      description:
        'The circulation mode could not be read, or a required migration is pending',
      type,
    }),
  );
  const conflict = ApiConflictResponse({
    description: 'Conflicts with the current state of the record',
    type,
  });
  const unprocessable = ApiUnprocessableEntityResponse({
    description: 'Well-formed but refused by a library rule (stable `code`)',
    type,
  });
  return (target) => {
    shared(target);
    const prototype = target.prototype as object;
    for (const key of Object.getOwnPropertyNames(prototype)) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, key);
      const handler: unknown = descriptor?.value;
      if (
        !descriptor ||
        key === 'constructor' ||
        typeof handler !== 'function'
      ) {
        continue;
      }
      const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
      if (method === undefined || method === RequestMethod.GET) continue;
      conflict(prototype, key, descriptor);
      unprocessable(prototype, key, descriptor);
    }
  };
}
