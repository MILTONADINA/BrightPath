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
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  TvetAccommodationGrant,
  TvetAccommodationGrantGuard,
  type TvetAccommodationRequestContext,
} from './competency/tvet-accommodation-grant.guard';
import { TvetCompetencyAccommodationsService } from './competency/tvet-competency-accommodations.service';
import { TvetCompetencyAccommodationPageView } from './dto/tvet-competency-response.dto';
import { TvetCompetencyAccommodationListQueryDto } from './dto/tvet-competency-versions.dto';

/** Feature 91 FR-022: approval records, to a holder of either grant. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, TvetAccommodationGrantGuard)
export class TvetCompetencyAccommodationsController {
  constructor(
    private readonly accommodations: TvetCompetencyAccommodationsService,
  ) {}

  @Get('accommodations')
  @TvetAccommodationGrant(
    'query',
    'tvet.accommodation.read',
    'tvet.competency.accommodation.approve',
  )
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'List the accommodation records of a learner and unit version',
  })
  @ApiResponse({
    status: 200,
    type: TvetCompetencyAccommodationPageView,
    description: 'Paged records, newest first (max 100)',
  })
  @ProjectResponseOnto(TvetCompetencyAccommodationPageView)
  list(
    @Query() query: TvetCompetencyAccommodationListQueryDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.accommodations.listAccommodations(
      req.accommodationCaller!,
      query,
    );
  }
}
