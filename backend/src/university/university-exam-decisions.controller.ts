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
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamDecisionsService } from './university-exam-decisions.service';
import { UniversityExamAttemptsService } from './university-exam-attempts.service';
import { RecordRegistrationDecisionDto } from './dto/university-exam-decision.dto';
import { RecordExamAttemptDto } from './dto/university-exam-attempt.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamAttemptView,
  UniversityExamRegistrationDecisionView,
} from './dto/university-exam-registration-response.dto';

/** FR-004 registration decisions and FR-006 attempt history. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/registrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamDecisionsController {
  constructor(
    private readonly decisions: UniversityExamDecisionsService,
    private readonly attempts: UniversityExamAttemptsService,
  ) {}

  @Post(':id/attempts')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_REGISTRATION_DECIDE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record a supplementary, retake or deferred attempt',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamAttemptView,
    description: 'Attempt recorded',
  })
  @ApiResponse({
    status: 409,
    description: 'Registration not approved or intent reused',
  })
  recordAttempt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordExamAttemptDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.attempts.recordAttempt(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Post(':id/decisions')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_REGISTRATION_DECIDE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record an approval, denial, cancellation, expiry or correction',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamRegistrationDecisionView,
    description: 'Decision recorded',
  })
  @ApiResponse({ status: 404, description: 'Registration not found' })
  @ApiResponse({
    status: 409,
    description: 'Transition not allowed or changed',
  })
  recordDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordRegistrationDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.decisions.recordDecision(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
