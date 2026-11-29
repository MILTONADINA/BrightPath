import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../../common/request-identity';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import {
  LmsJourneyAdmissionGuard,
  LmsJourneyOperationRoute,
} from './lms-assignment-journey-admission.guard';
import { noStore } from './lms-assignment-journey-http.helper';
import { LmsAssignmentLearnerReadService } from './lms-assignment-learner-read.service';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { LmsAssignmentJourneyPageQueryDto } from '../dto/lms-assignment-journey.dto';
import {
  LmsAssignmentJourneyLearnerAttemptPageDto,
  LmsAssignmentJourneyLearnerResultsDto,
  LmsAssignmentJourneyPublishedVersionDto,
} from '../dto/lms-assignment-journey-response.dto';

/**
 * Feature 64 learner reads. The learner is always the verified principal (FR-013); every
 * assignment outside the caller's current audience answers 404 (FR-004). Submitting is feature
 * 65's POST /lms/assignments/:id/submit (DC-1); this controller writes no attempt.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiResponse({
  status: 404,
  description: 'Not found or RELEASE.OPERATION.DISABLED',
})
@Controller('assignments')
@UseGuards(SupabaseGuard, LmsJourneyAdmissionGuard)
export class LmsAssignmentJourneyLearnerController {
  constructor(
    private readonly attempts: LmsAssignmentLearnerReadService,
    private readonly results: LmsAssignmentResultService,
  ) {}

  @Get(':id/published-version')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'The exact published version the learner may read' })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentJourneyPublishedVersionDto,
    description: 'Published version',
  })
  publishedVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    noStore(res);
    return this.attempts.publishedVersion(
      requestTenantId(req),
      requestActorId(req),
      id,
    );
  }

  @Get(':id/attempts/me')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: "The caller's attempts with file states" })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentJourneyLearnerAttemptPageDto,
    description: 'Cursor page of attempts',
  })
  myAttempts(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsAssignmentJourneyPageQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    noStore(res);
    return this.attempts.listMine(
      requestTenantId(req),
      requestActorId(req),
      id,
      query,
    );
  }

  @Get(':id/results/me')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.READ_RECEIPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Released results with separate delivery and read state',
  })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentJourneyLearnerResultsDto,
    description: 'Released result versions',
  })
  myResults(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    noStore(res);
    return this.results.learnerResults(
      requestTenantId(req),
      requestActorId(req),
      id,
    );
  }

  @Post('results/:resultId/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.READ_RECEIPT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Learner read receipt (never inferred from delivery)',
  })
  @ApiResponse({ status: 204, description: 'Recorded' })
  async markRead(
    @Param('resultId', ParseUUIDPipe) resultId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.results.markRead(
      requestTenantId(req),
      requestActorId(req),
      resultId,
    );
  }
}
