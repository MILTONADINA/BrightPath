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
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorReplaceService } from './university-exam-invigilator-replace.service';
import { UniversityExamInvigilatorPolicyService } from './university-exam-invigilator-policy.service';
import { UniversityExamInvigilatorAcknowledgmentService } from './university-exam-invigilator-acknowledgment.service';
import {
  CorrectInvigilatorDto,
  RecordInvigilatorAcknowledgmentDto,
  ReplaceInvigilatorDto,
  SetInvigilatorPolicyDto,
  TransitionInvigilatorDto,
} from './dto/university-exam-invigilator-lifecycle.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';

/** FR-011 invigilator lifecycle transitions, corrections, replacement and policy. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/invigilators')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamInvigilatorLifecycleController {
  constructor(
    private readonly lifecycle: UniversityExamInvigilatorLifecycleService,
    private readonly replacement: UniversityExamInvigilatorReplaceService,
    private readonly policy: UniversityExamInvigilatorPolicyService,
    private readonly acknowledgment: UniversityExamInvigilatorAcknowledgmentService,
  ) {}

  @Post('policy')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_INVIGILATOR_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Set the invigilator acknowledgment policy (new version)',
  })
  @ApiResponse({ status: 201, description: 'Policy version recorded' })
  setPolicy(
    @Body() dto: SetInvigilatorPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policy.setPolicy(universityAuthorizationContext(req), dto);
  }

  @Post('acknowledgments')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_INVIGILATOR_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record a staff acknowledgment for a timetable slot (FR-011)',
  })
  @ApiResponse({ status: 201, description: 'Acknowledgment recorded' })
  @ApiResponse({ status: 409, description: 'Authority lapsed or conflict' })
  recordAcknowledgment(
    @Body() dto: RecordInvigilatorAcknowledgmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.acknowledgment.record(universityAuthorizationContext(req), dto);
  }

  @Post(':id/transitions')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_INVIGILATOR_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Transition an invigilator assignment along its lifecycle',
  })
  @ApiResponse({ status: 201, description: 'Transition recorded' })
  @ApiResponse({
    status: 409,
    description: 'Stale base version or refused transition',
  })
  transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionInvigilatorDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lifecycle.transition(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Post(':id/corrections')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_INVIGILATOR_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Correct the latest invigilator transition' })
  @ApiResponse({ status: 201, description: 'Correction recorded' })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectInvigilatorDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lifecycle.correct(universityAuthorizationContext(req), id, dto);
  }

  @Post(':id/replacement')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_INVIGILATOR_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Replace an invigilator under the acknowledgment policy',
  })
  @ApiResponse({ status: 201, description: 'Replacement recorded' })
  @ApiResponse({
    status: 409,
    description: 'Policy, authority or lifecycle refusal',
  })
  replace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceInvigilatorDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.replacement.replace(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
