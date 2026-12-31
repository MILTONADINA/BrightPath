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
  listRulePublications,
  submitRuleRequest,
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
  TvetCompetencyRuleRequestDto,
  TvetRulePublicationPageView,
  TvetRulePublicationQueryDto,
} from './dto/tvet-governed-producers.dto';
import {
  TvetGovernedQueryDto,
  TvetGovernedRequestPageView,
  TvetGovernedRequestView,
  TvetGovernedReviewDto,
  TvetGovernedReviewView,
} from './dto/tvet-governed-records.dto';

/** J160: draft, named review and history of competency rule versions. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused with a stable code' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard, TvetProducerNamedGuard)
export class TvetCompetencyRuleController {
  constructor(private readonly service: TvetGovernedProducersService) {}

  @Post('competency-rule-requests')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_rule_versions')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Draft a competency rule version' })
  @ProjectedResponse(TvetGovernedRequestView, { created: true })
  submit(
    @Body() dto: TvetCompetencyRuleRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return submitRuleRequest(this.service, req, dto);
  }

  @Get('competency-rule-requests')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_rule_versions')
  @ApiOperation({
    summary: 'List requests to publish a competency rule version',
  })
  @ProjectedResponse(TvetGovernedRequestPageView)
  list(@Query() query: TvetGovernedQueryDto, @Req() req: AuthenticatedRequest) {
    return listGovernedRequests(
      this.service,
      req,
      'competency_rule_versions',
      query,
    );
  }

  @Post('competency-rule-requests/:requestId/review')
  @HttpCode(HttpStatus.OK)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_rule_versions')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Publish or reject a competency rule version' })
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
      'competency_rule_versions',
      requestId,
      dto,
    );
  }

  @Get('competency-rule-publications')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_rule_versions')
  @ApiOperation({ summary: 'List published versions of one competency rule' })
  @ProjectedResponse(TvetRulePublicationPageView)
  publications(
    @Query() query: TvetRulePublicationQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return listRulePublications(this.service, req, query);
  }
}
