import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SurfaceContractsReleaseReadinessResponseDto } from './dto/release-readiness.dto';
import {
  PlatformReleaseReadinessReader,
  type ReleaseReadinessResult,
} from './platform-release-readiness.helper';

/**
 * Provisional per-route limits on the shared PostgresThrottlerStorage tiers
 * (counters shared across instances, fail-closed; SECURITY_SPEC 1.2). Tighter
 * than the global defaults; calibrated later by LB-34.
 */
export const RELEASE_READINESS_THROTTLE = {
  short: { limit: 2, ttl: 1000 },
  medium: { limit: 10, ttl: 10000 },
  long: { limit: 30, ttl: 60000 },
} as const;

/**
 * Feature 35 FR-013 / US-35.5: read-only operator manifest viewer. There is
 * deliberately no write route: manifests change only through the signed
 * manifest flow (ADR-007), never through the API.
 */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/release')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformReleaseReadinessController {
  constructor(private readonly reader: PlatformReleaseReadinessReader) {}

  @Get('readiness')
  @Roles(UserRole.PLATFORM_ADMIN)
  @Throttle(RELEASE_READINESS_THROTTLE)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Read the release artifact manifest (operator, read only)',
    description:
      'Returns the verified artifact member table, or a typed empty ' +
      '("no admitted set") or error state. Never returns secrets, ' +
      'environment values, connection strings or tenant identifiers.',
  })
  @ApiOkResponse({ type: SurfaceContractsReleaseReadinessResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'PLATFORM_ADMIN only' })
  @ApiTooManyRequestsResponse({ description: 'Rate limited (Retry-After)' })
  getReadiness(): Promise<ReleaseReadinessResult> {
    return this.reader.read();
  }
}
