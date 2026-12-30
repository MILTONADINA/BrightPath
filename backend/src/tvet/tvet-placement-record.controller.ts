import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ProjectedResponse } from '../common/validation/response-projection';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  listGovernedRequests,
  reviewGovernedRequest,
  submitPlacementRecordRequest,
} from './competency/tvet-governed-records-controller.helper';
import {
  GovernedRecords,
  TvetGovernedRecordsGuard,
} from './competency/tvet-governed-records.guard';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import {
  TvetGovernedQueryDto,
  TvetGovernedRequestPageView,
  TvetGovernedRequestView,
  TvetGovernedReviewDto,
  TvetGovernedReviewView,
  TvetPlacementRecordRequestDto,
} from './dto/tvet-governed-records.dto';

/** Feature 92 FR-018: publish a placement record through request and review. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused with a stable code' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/placement-record-requests')
// Admission is the stored grant below; a role label opens nothing here.
@UseGuards(SupabaseGuard, RolesGuard, TvetGovernedRecordsGuard)
@SkipRoles()
export class TvetPlacementRecordController {
  constructor(private readonly service: TvetGovernedProducersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @GovernedRecords('placement_records', 'draft')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Draft a placement record version' })
  @ProjectedResponse(TvetGovernedRequestView, { created: true })
  submit(
    @Body() dto: TvetPlacementRecordRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return submitPlacementRecordRequest(this.service, req, dto);
  }

  @Get()
  @GovernedRecords('placement_records', 'list')
  @ApiOperation({ summary: 'List placement record requests' })
  @ProjectedResponse(TvetGovernedRequestPageView)
  list(@Query() query: TvetGovernedQueryDto, @Req() req: AuthenticatedRequest) {
    return listGovernedRequests(this.service, req, 'placement_records', query);
  }

  @Post(':requestId/review')
  @HttpCode(HttpStatus.OK)
  @GovernedRecords('placement_records', 'review')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Publish or reject a placement record request' })
  @ApiParam({ name: 'requestId', format: 'uuid' })
  @ProjectedResponse(TvetGovernedReviewView)
  review(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto: TvetGovernedReviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return reviewGovernedRequest(
      this.service,
      req,
      'placement_records',
      requestId,
      dto,
    );
  }
}
