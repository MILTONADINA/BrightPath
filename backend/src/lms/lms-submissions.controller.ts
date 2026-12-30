import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES as CAP } from '../common/capabilities/lms-assignment-model.capabilities';
import {
  LmsAssignmentModelAttemptDto,
  LmsAssignmentModelSubmitDto,
  LmsAssignmentModelWithdrawDto,
} from './dto/lms-assignment-model.dto';
import { LmsAssignmentSubmitViewDto } from './dto/lms-assignment-model-response.dto';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import {
  LmsAssignmentModelCapabilityGuard,
  RequireLmsAssignmentModelCapability,
} from './lms-assignment-model-capability.guard';
import { LmsAttemptSubmitService } from './lms-attempt-submit.service';
import { LmsAttemptLifecycleService } from './lms-attempt-lifecycle.service';
import { LmsAttemptWithdrawService } from './lms-attempt-withdraw.service';
import { requireIdempotencyKey } from './lms-idempotency-header.helper';
import { OwnActNotImpersonatedGuard } from './request-school-capability.helper';

/**
 * LmsSubmissionsController — the learner side of the assignment model. Student, tenant and
 * school come from the principal, never the client. Submit returns the original receipt
 * on a replay; attempt creation and withdrawal need their exact capability
 * (feature 65 FR-009).
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('assessment')
@Roles(UserRole.STUDENT)
export class LmsSubmissionsController {
  constructor(
    private readonly submitService: LmsAttemptSubmitService,
    private readonly lifecycleService: LmsAttemptLifecycleService,
    private readonly withdrawService: LmsAttemptWithdrawService,
  ) {}

  @Post('assignments/:id/submit')
  @UseGuards(OwnActNotImpersonatedGuard)
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      "Submit the caller's own attempt; a replay returns the first receipt",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    description:
      'Attempt accepted with its authoritative receipt (or the original on a replay)',
  })
  @ApiResponse({
    status: 400,
    description: 'SUBMISSION_PAYLOAD_INVALID (draft kept)',
  })
  @ApiResponse({
    status: 409,
    description:
      'SUBMISSION_ATTEMPTS_EXHAUSTED or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({ status: 404, description: 'Assignment or student not found' })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentModelSubmitDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.submitService.submit(
      req.user.sub,
      id,
      dto,
      requireIdempotencyKey(req.headers),
    );
  }

  @Post('assignments/:id/attempts')
  @UseGuards(OwnActNotImpersonatedGuard, LmsAssignmentModelCapabilityGuard)
  @RequireLmsAssignmentModelCapability(CAP.ATTEMPT_CREATE)
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Create or continue a draft attempt (the server allocates its identity)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LmsAssignmentSubmitViewDto })
  createAttempt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentModelAttemptDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<LmsAssignmentSubmitViewDto> {
    return this.lifecycleService.createDraft(
      req.user.sub,
      id,
      dto,
      requireIdempotencyKey(req.headers),
    );
  }

  @Post('assignments/:id/attempts/:attemptId/withdraw')
  @UseGuards(OwnActNotImpersonatedGuard, LmsAssignmentModelCapabilityGuard)
  @RequireLmsAssignmentModelCapability(CAP.ATTEMPT_WITHDRAW)
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Withdraw a submitted attempt (a versioned transition with a reason)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'attemptId', format: 'uuid' })
  @ApiOkResponse({ type: LmsAssignmentSubmitViewDto })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: LmsAssignmentModelWithdrawDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<LmsAssignmentSubmitViewDto> {
    return this.withdrawService.withdraw(
      req.user.sub,
      id,
      attemptId,
      dto,
      requireIdempotencyKey(req.headers),
    );
  }
}
