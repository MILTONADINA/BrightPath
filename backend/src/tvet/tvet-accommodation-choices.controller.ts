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
import { TvetAccommodationChoicesService } from './competency/tvet-accommodation-choices.service';
import {
  TvetAccommodationLearnerChoicePageDto,
  TvetAccommodationLearnerQueryDto,
  TvetAccommodationPageQueryDto,
  TvetAccommodationUnitChoicePageDto,
} from './dto/tvet-accommodation-request.dto';

/** Feature 91 FR-023: what the person entering a request picks from. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/accommodation-choices')
@UseGuards(SupabaseGuard, TvetAccommodationGrantGuard)
export class TvetAccommodationChoicesController {
  constructor(private readonly choices: TvetAccommodationChoicesService) {}

  @Get('learners')
  @TvetAccommodationGrant('query', 'tvet.competency.accommodation.approve')
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'List learners to pick from (max 100)' })
  @ApiResponse({ status: 200, type: TvetAccommodationLearnerChoicePageDto })
  @ProjectResponseOnto(TvetAccommodationLearnerChoicePageDto)
  learners(
    @Query() query: TvetAccommodationLearnerQueryDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.choices.learners(req.accommodationCaller!, query);
  }

  @Get('unit-versions')
  @TvetAccommodationGrant('query', 'tvet.competency.accommodation.approve')
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'List unit versions and their adjustments (max 100)',
  })
  @ApiResponse({ status: 200, type: TvetAccommodationUnitChoicePageDto })
  @ProjectResponseOnto(TvetAccommodationUnitChoicePageDto)
  unitVersions(
    @Query() query: TvetAccommodationPageQueryDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.choices.unitVersions(req.accommodationCaller!, query);
  }
}
