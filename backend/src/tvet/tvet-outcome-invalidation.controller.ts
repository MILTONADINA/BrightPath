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
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { TVET_COMPETENCY_ROUTE_ROLES } from './competency/tvet-competency-controller.helper';
import {
  readInvalidation,
  recordInvalidationFollowUp,
  submitInvalidationRequest,
} from './competency/tvet-governed-producers-controller.helper';
import {
  listGovernedRequests,
  reviewGovernedRequest,
} from './competency/tvet-governed-records-controller.helper';
import {
  AdmitsNamedProducer,
  TvetProducerNamedGuard,
} from './competency/tvet-producer-named.guard';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import {
  TvetInvalidationReadQueryDto,
  TvetInvalidationReviewDto,
  TvetInvalidationReviewReceiptView,
  TvetInvalidationView,
  TvetOutcomeInvalidationRequestDto,
} from './dto/tvet-governed-producers.dto';
import {
  TvetGovernedQueryDto,
  TvetGovernedRequestPageView,
  TvetGovernedRequestView,
  TvetGovernedReviewDto,
  TvetGovernedReviewView,
} from './dto/tvet-governed-records.dto';

/** J162: draft, named review, read and follow-up of outcome invalidations. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused with a stable code' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard, TvetProducerNamedGuard)
export class TvetOutcomeInvalidationController {
  constructor(private readonly service: TvetGovernedProducersService) {}

  @Post('outcome-invalidation-requests')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_outcome_invalidations')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Draft an outcome invalidation' })
  @ProjectedResponse(TvetGovernedRequestView, { created: true })
  submit(
    @Body() dto: TvetOutcomeInvalidationRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return submitInvalidationRequest(this.service, req, dto);
  }

  @Get('outcome-invalidation-requests')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_outcome_invalidations')
  @ApiOperation({ summary: 'List requests to publish an outcome invalidation' })
  @ProjectedResponse(TvetGovernedRequestPageView)
  list(@Query() query: TvetGovernedQueryDto, @Req() req: AuthenticatedRequest) {
    return listGovernedRequests(
      this.service,
      req,
      'competency_outcome_invalidations',
      query,
    );
  }

  @Post('outcome-invalidation-requests/:requestId/review')
  @HttpCode(HttpStatus.OK)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_outcome_invalidations')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Publish or reject an outcome invalidation' })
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

  @Get('outcome-invalidations/:invalidationId')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_outcome_invalidations')
  @ApiOperation({ summary: 'Read one invalidation and its reviews' })
  @ApiParam({ name: 'invalidationId', format: 'uuid' })
  @ProjectedResponse(TvetInvalidationView)
  read(
    @Param('invalidationId', ParseUUIDPipe) invalidationId: string,
    @Query() query: TvetInvalidationReadQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return readInvalidation(this.service, req, invalidationId, query);
  }

  @Post('outcome-invalidations/:invalidationId/reviews')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_outcome_invalidations')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Record the follow-up review of an invalidation' })
  @ApiParam({ name: 'invalidationId', format: 'uuid' })
  @ProjectedResponse(TvetInvalidationReviewReceiptView, { created: true })
  recordReview(
    @Param('invalidationId', ParseUUIDPipe) invalidationId: string,
    @Body() dto: TvetInvalidationReviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return recordInvalidationFollowUp(this.service, req, invalidationId, dto);
  }
}
