import { applyDecorators, type Type } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { LibraryFinePageResponseDto } from './dto/library-fine-page-response.dto';
import { Roles } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import type { LibraryCapability } from '../common/graph-library-policy-helper';
import {
  LIBRARY_CAPABILITY_ROLES,
  LIBRARY_THROTTLE,
} from './library-organization-scope.helper';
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
  } = {},
): MethodDecorator {
  const roles =
    typeof gate === 'string' ? LIBRARY_CAPABILITY_ROLES[gate] : gate;
  const bucket = options.bucket === undefined ? 'DESK' : options.bucket;
  return applyDecorators(
    Roles(...roles),
    ...(bucket ? [Throttle(LIBRARY_THROTTLE[bucket])] : []),
    LibraryOperation(summary, type, options.status),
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
