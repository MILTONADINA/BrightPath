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
  submitQualificationRequest,
} from './competency/tvet-governed-records-controller.helper';
import {
  GovernedRecords,
  TvetGovernedRecordsGuard,
} from './competency/tvet-governed-records.guard';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import {
  TvetAssessorQualificationRequestDto,
  TvetGovernedQueryDto,
  TvetGovernedRequestPageView,
  TvetGovernedRequestView,
  TvetGovernedReviewDto,
  TvetGovernedReviewView,
} from './dto/tvet-governed-records.dto';

/** Feature 91 FR-022: grant or withdraw through request and named review. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused with a stable code' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/assessor-qualification-requests')
// Admission is the stored grant below; a role label opens nothing here.
@UseGuards(SupabaseGuard, RolesGuard, TvetGovernedRecordsGuard)
@SkipRoles()
export class TvetAssessorQualificationController {
  constructor(private readonly service: TvetGovernedProducersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @GovernedRecords('competency_assessor_qualifications', 'draft')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Draft an assessor qualification change' })
  @ProjectedResponse(TvetGovernedRequestView, { created: true })
  submit(
    @Body() dto: TvetAssessorQualificationRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return submitQualificationRequest(this.service, req, dto);
  }

  @Get()
  @GovernedRecords('competency_assessor_qualifications', 'list')
  @ApiOperation({ summary: 'List assessor qualification requests' })
  @ProjectedResponse(TvetGovernedRequestPageView)
  list(@Query() query: TvetGovernedQueryDto, @Req() req: AuthenticatedRequest) {
    return listGovernedRequests(
      this.service,
      req,
      'competency_assessor_qualifications',
      query,
    );
  }

  @Post(':requestId/review')
  @HttpCode(HttpStatus.OK)
  @GovernedRecords('competency_assessor_qualifications', 'review')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Publish or reject a qualification request' })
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
      'competency_assessor_qualifications',
      requestId,
      dto,
    );
  }
}
