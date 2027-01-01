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
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { TVET_COMPETENCY_ROUTE_ROLES } from './competency/tvet-competency-controller.helper';
import {
  listGovernedRequests,
  reviewGovernedRequest,
  submitInvalidationRequest,
} from './competency/tvet-governed-records-controller.helper';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import { TvetInvalidationRequestDto } from './dto/tvet-competency-approvals.dto';
import {
  TvetGovernedQueryDto,
  TvetGovernedRequestPageView,
  TvetGovernedRequestView,
  TvetGovernedReviewDto,
  TvetGovernedReviewView,
} from './dto/tvet-governed-records.dto';
import { TvetProducerStepUpGuard } from './tvet-producer-step-up.guard';

/** Feature 91 FR-017: request, then a named second person's decision. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused with a stable code' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/outcome-invalidation-requests')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetInvalidationRequestController {
  constructor(private readonly service: TvetGovernedProducersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Draft an outcome invalidation' })
  @ProjectedResponse(TvetGovernedRequestView, { created: true })
  submit(
    @Body() dto: TvetInvalidationRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return submitInvalidationRequest(this.service, req, dto);
  }

  @Get()
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @ApiOperation({ summary: 'List requests for an outcome invalidation' })
  @ProjectedResponse(TvetGovernedRequestPageView)
  list(@Query() query: TvetGovernedQueryDto, @Req() req: AuthenticatedRequest) {
    return listGovernedRequests(
      this.service,
      req,
      'competency_outcome_invalidations',
      query,
    );
  }

  @Post(':requestId/review')
  @HttpCode(HttpStatus.OK)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @UseGuards(TvetProducerStepUpGuard)
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Approve or reject a request for an outcome invalidation',
  })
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
      'competency_outcome_invalidations',
      requestId,
      dto,
    );
  }
}
