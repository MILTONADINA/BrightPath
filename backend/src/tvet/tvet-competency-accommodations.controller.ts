import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TVET_COMPETENCY_ROUTE_ROLES,
  tvetCompetencyRequest,
} from './competency/tvet-competency-controller.helper';
import { TvetCompetencyAccommodationsService } from './competency/tvet-competency-accommodations.service';
import { TvetCompetencyAccommodationPageView } from './dto/tvet-competency-response.dto';
import { TvetCompetencyAccommodationListQueryDto } from './dto/tvet-competency-versions.dto';

/** Feature 91 FR-022: the guard chain of `POST /tvet/accommodations`. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetCompetencyAccommodationsController {
  constructor(
    private readonly accommodations: TvetCompetencyAccommodationsService,
  ) {}

  @Get('accommodations')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'List the accommodation records of a learner and unit version',
  })
  @ApiResponse({
    status: 200,
    type: TvetCompetencyAccommodationPageView,
    description: 'Paged records, newest first (max 100)',
  })
  list(
    @Query() query: TvetCompetencyAccommodationListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.accommodations.listAccommodations(tenantId, query, actor);
  }
}
