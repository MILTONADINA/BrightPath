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
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { uxJourneysActorOf } from './ux-journeys-actor.helper';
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
  @SkipRoles()
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary:
      "Current principal's admitted operations for one surface, with release state and reason code",
  })
  @ApiOkResponse({ type: UxJourneysCapabilityProjectionDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant context required' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  project(
    @Query() query: UxJourneysCapabilitiesQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UxJourneysCapabilityProjectionDto> {
    const { tenantId, userId } = uxJourneysActorOf(req);
    return this.capabilities.project(tenantId, userId, query);
  }
}
