import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import { TvetAccommodationRequestsService } from './competency/tvet-accommodation-requests.service';
import {
  ApproveTvetAccommodationRequestDto,
  CreateTvetAccommodationRequestDto,
  TvetAccommodationPageQueryDto,
  TvetAccommodationRequestCreatedDto,
  TvetAccommodationRequestDetailDto,
  TvetAccommodationRequestPageDto,
  TvetAccommodationSchoolQueryDto,
} from './dto/tvet-accommodation-request.dto';
import { TvetCompetencyAccommodationView } from './dto/tvet-competency-response.dto';

/** Feature 91 FR-023: accommodation requests (two different people). */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/accommodation-requests')
@UseGuards(SupabaseGuard, TvetAccommodationGrantGuard)
export class TvetAccommodationRequestsController {
  constructor(private readonly requests: TvetAccommodationRequestsService) {}

  @Get()
  @TvetAccommodationGrant(
    'query',
    'tvet.accommodation.read',
    'tvet.competency.accommodation.approve',
  )
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'List accommodation requests, without reasons' })
  @ApiResponse({ status: 200, type: TvetAccommodationRequestPageDto })
  @ProjectResponseOnto(TvetAccommodationRequestPageDto)
  list(
    @Query() query: TvetAccommodationPageQueryDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.requests.list(req.accommodationCaller!, query);
  }

  @Get(':id')
  @TvetAccommodationGrant(
    'query',
    'tvet.accommodation.read',
    'tvet.competency.accommodation.approve',
  )
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'Read one accommodation request with its reason' })
  @ApiResponse({ status: 200, type: TvetAccommodationRequestDetailDto })
  @ProjectResponseOnto(TvetAccommodationRequestDetailDto)
  read(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() _query: TvetAccommodationSchoolQueryDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.requests.read(req.accommodationCaller!, id);
  }

  @Post()
  @TvetAccommodationGrant('body', 'tvet.competency.accommodation.approve')
  @Throttle({ short: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Enter an accommodation request' })
  @ApiResponse({ status: 201, type: TvetAccommodationRequestCreatedDto })
  @ProjectResponseOnto(TvetAccommodationRequestCreatedDto)
  enter(
    @Body() dto: CreateTvetAccommodationRequestDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.requests.enter(req.accommodationCaller!, dto);
  }

  @Post(':id/approval')
  @TvetAccommodationGrant('body', 'tvet.competency.accommodation.approve')
  @Throttle({ short: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Approve a request another person entered' })
  @ApiResponse({ status: 201, type: TvetCompetencyAccommodationView })
  @ProjectResponseOnto(TvetCompetencyAccommodationView)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveTvetAccommodationRequestDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.requests.approve(req.accommodationCaller!, id, dto);
  }
}
