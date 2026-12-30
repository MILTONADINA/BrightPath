import {
  Body,
  Controller,
  Get,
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
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import {
  LmsJourneyAdmissionGuard,
  LmsJourneyOperationRoute,
} from './lms-assignment-journey-admission.guard';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { LmsAssignmentGraderList } from './lms-assignment-grader-list.helper';
import {
  LmsAssignmentJourneyGraderAttemptPageDto,
  LmsAssignmentJourneyGraderAttemptQueryDto,
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyRecordResultDto,
} from '../dto/lms-assignment-journey.dto';
import {
  LmsAssignmentJourneyResultHistoryDto,
  LmsAssignmentJourneyResultRecordedDto,
} from '../dto/lms-assignment-journey-response.dto';
import * as routes from './lms-assignment-journey-results-routes.helper';

/** Feature 64 grader routes: versioned results and their lineage (US-64.3). */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiResponse({
  status: 404,
  description: 'Not found or RELEASE.OPERATION.DISABLED',
})
@Controller('assignments')
@UseGuards(SupabaseGuard, LmsJourneyAdmissionGuard)
export class LmsAssignmentJourneyResultsController {
  constructor(
    private readonly results: LmsAssignmentResultService,
    private readonly graderList: LmsAssignmentGraderList,
  ) {}

  @Get(':id/attempts')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.RECORD_RESULT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Grader attempt list of an assignment (scoped, paginated, minimum learner fields)',
  })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentJourneyGraderAttemptPageDto,
    description: 'Cursor page of attempts',
  })
  @ApiResponse({
    status: 404,
    description:
      'LMS.ASSIGNMENT.NOT_FOUND: stale assignment, revoked grant or other school',
  })
  attempts(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsAssignmentJourneyGraderAttemptQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LmsAssignmentJourneyGraderAttemptPageDto> {
    return routes.attempts(this.graderList, id, query, req, res);
  }

  @Post('submissions/:attemptId/results')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.RECORD_RESULT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Durable idempotency key',
  })
  @ApiOperation({
    summary: 'Record marks and feedback as a new result version',
  })
  @ApiResponse({
    status: 201,
    type: LmsAssignmentJourneyResultRecordedDto,
    description: '{ resultId, resultVersion, state }',
  })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentJourneyResultRecordedDto,
    description: 'Replay of the same intent',
  })
  @ApiResponse({
    status: 403,
    description: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED',
  })
  @ApiResponse({
    status: 409,
    description: 'STALE_BASE_RESULT, POLICY_REQUIRED or INTENT_REUSED',
  })
  @ApiResponse({
    status: 422,
    description: 'LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE',
  })
  async record(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: LmsAssignmentJourneyRecordResultDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return routes.record(this.results, attemptId, dto, req, res);
  }

  @Get('submissions/:attemptId/results')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.RECORD_RESULT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Result version lineage of an attempt, newest first',
  })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentJourneyResultHistoryDto,
    description: 'Page of result versions',
  })
  history(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Query() query: LmsAssignmentJourneyPageQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return routes.history(this.results, attemptId, query, req, res);
  }
}
