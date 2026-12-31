import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { uxJourneysViewerOf } from './ux-journeys-actor.helper';
import {
  UxJourneysCapabilitiesQueryDto,
  UxJourneysCapabilityProjectionDto,
} from './dto/ux-journeys-capabilities.dto';
import { UxJourneysCapabilitiesService } from './ux-journeys-capabilities.service';

@ApiTags('Capabilities')
@ApiBearerAuth('supabase-jwt')
@Controller('me')
@UseGuards(SupabaseGuard, RolesGuard)
export class UxJourneysCapabilitiesController {
  constructor(private readonly capabilities: UxJourneysCapabilitiesService) {}

  @Get('capabilities')
  // Every authenticated principal may read its OWN projection; the answer is
  // derived from the signed profile and live grants, never from a role label.
  // A principal with no tenant reads the PLATFORM-scope projection (feature-30
  // line 153): no tenant is required to learn one's own authority.
  @SkipRoles()
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary:
      "Current principal's admitted operations for one surface, with release state and reason code",
  })
  @ApiOkResponse({ type: UxJourneysCapabilityProjectionDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  project(
    @Query() query: UxJourneysCapabilitiesQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UxJourneysCapabilityProjectionDto> {
    const { tenantId, userId } = uxJourneysViewerOf(req);
    requestGrantPrincipalId(req);
    const snapshot = readSnapshot(req);
    if (
      snapshot?.assurance === 'aal2' &&
      !snapshot.revoked &&
      snapshot.subjectId === userId &&
      snapshot.tenantId === tenantId
    ) {
      return this.capabilities.project(tenantId, userId, query, true);
    }
    return this.capabilities.project(tenantId, userId, query);
  }
}
