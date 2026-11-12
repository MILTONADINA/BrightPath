import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiParam, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { LmsSubmissionsService } from './lms-submissions.service';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { LMS_JOURNEY_OPERATION } from '../assignments/journey/lms-assignment-journey.operations';
import {
  idempotencyHeader,
  replayAware,
} from '../assignments/journey/lms-assignment-journey-http.helper';
import { LmsLegacyCutoverRoute } from '../assignments/journey/legacy/lms-assignment-legacy-route.decorator';
import { LmsAssignmentJourneyLegacyAttemptResponseDto } from '../assignments/journey/legacy/lms-assignment-legacy.dto';

/**
 * LmsSubmissionsController — the deprecated LMS "submit my work" route. Feature 64 cutover:
 * denied by LmsJourneyAdmissionGuard until a release profile admits SUBMIT_ATTEMPT, then
 * delegated to the one attempt service. Student + tenant come from the JWT, never the body.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('assessment')
export class LmsSubmissionsController {
  constructor(private readonly service: LmsSubmissionsService) {}

  @Post('assignments/:id/submit')
  @Roles(UserRole.STUDENT)
  @LmsLegacyCutoverRoute({
    operation: LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT,
    summary: "Submit the caller's own work (delegates to the one attempt service)",
    replacement: 'POST /assignments/:id/attempts',
    idempotent: true,
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    description: 'Attempt outcome',
    type: LmsAssignmentJourneyLegacyAttemptResponseDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Replay of the same intent',
    type: LmsAssignmentJourneyLegacyAttemptResponseDto,
  })
  @ApiResponse({ status: 403, description: 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED (file_urls)' })
  @ApiResponse({ status: 409, description: 'ATTEMPT_CONFLICTED or INTENT_REUSED' })
  @ApiResponse({ status: 422, description: 'ATTEMPT_REJECTED' })
  async submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAssignmentDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const outcome = await this.service.submit(
      requestTenantId(req),
      requestActorId(req),
      id,
      dto,
      idempotencyHeader(req.headers ?? {}),
    );
    return replayAware(res, outcome);
  }
}
