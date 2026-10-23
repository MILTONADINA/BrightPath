import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ReleaseDiscoveryQueryDto,
  ReleaseDiscoveryResponseDto,
} from './dto/release-discovery.dto';
import { ReleaseDiscoveryService } from './release-discovery.service';
import type { ReleaseDecision } from './release-envelope.types';

/**
 * INV-AUTHZ-033 — LB-12 server side. Itself a catalogued operation that a
 * profile must enable; in a deployed runtime without one, the release guard
 * refuses it before this controller runs.
 */
@ApiTags('Release')
@ApiBearerAuth('supabase-jwt')
@Controller('release')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReleaseDiscoveryController {
  constructor(private readonly discovery: ReleaseDiscoveryService) {}

  @Get('discovery')
  // Any authenticated principal may read the navigation projection; it is
  // not authority, and every listed operation keeps its own role policy.
  @SkipRoles()
  @ApiOperation({
    summary:
      'List the operations the selected release profile enables (navigation hint only)',
  })
  @ApiOkResponse({ type: ReleaseDiscoveryResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid discovery cursor or query' })
  @ApiUnauthorizedResponse({ description: 'No authenticated principal' })
  @ApiForbiddenResponse({
    description:
      'An authentication guard refused the principal (for example MFA or a forced password change is outstanding)',
  })
  @ApiTooManyRequestsResponse({ description: 'Request rate limit exceeded' })
  @ApiServiceUnavailableResponse({
    description:
      'No release authority admits this request (RELEASE_AUTHORITY_UNAVAILABLE)',
  })
  discover(
    @Query() query: ReleaseDiscoveryQueryDto,
    @Req() request: { releaseAdmission?: ReleaseDecision },
  ): Promise<ReleaseDiscoveryResponseDto> {
    return this.discovery.discover(query, request.releaseAdmission);
  }
}
