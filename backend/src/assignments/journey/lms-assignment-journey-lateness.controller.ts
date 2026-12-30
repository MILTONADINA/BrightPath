import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { LmsAssignmentLatenessFacts } from './lms-assignment-lateness-facts.helper';
import { LmsAssignmentJourneyPageQueryDto } from '../dto/lms-assignment-journey.dto';
import { LmsAssignmentJourneyLatenessFactPageDto } from '../dto/lms-assignment-journey-lateness-facts.dto';

/** Feature 64 US-64.4: staff read of append-only lateness facts (disabled until a profile admits it). */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('assignments')
@UseGuards(SupabaseGuard, LmsJourneyAdmissionGuard)
export class LmsAssignmentJourneyLatenessController {
  constructor(private readonly facts: LmsAssignmentLatenessFacts) {}

  @Get('lateness/:attemptId/facts')
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.READ_LATENESS)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Lateness fact versions of an attempt, newest first (originals retained)',
  })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentJourneyLatenessFactPageDto,
    description: 'Cursor page of facts',
  })
  @ApiResponse({
    status: 403,
    description: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED',
  })
  @ApiResponse({
    status: 404,
    description: 'LMS.ASSIGNMENT.NOT_FOUND or RELEASE.OPERATION.DISABLED',
  })
  list(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Query() query: LmsAssignmentJourneyPageQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LmsAssignmentJourneyLatenessFactPageDto> {
    noStore(res);
    return this.facts.list(
      requestTenantId(req),
      requestActorId(req),
      attemptId,
      query,
    );
  }
}
