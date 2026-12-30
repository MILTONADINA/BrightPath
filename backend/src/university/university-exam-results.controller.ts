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
import { UniversityExamResultsService } from './university-exam-results.service';
import { UniversityExamResultMarksService } from './university-exam-result-marks.service';
import {
  ApproveResultMarkDto,
  ConfigureGradingPolicyDto,
  EnterResultMarkDto,
} from './dto/university-exam-results.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamGradingPolicyView,
  UniversityExamMarkEntryView,
  UniversityExamResultApprovalView,
} from './dto/university-exam-results-response.dto';

/** FR-017 grading policy, mark entry and moderation/board approvals. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/results')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamResultsController {
  constructor(
    private readonly results: UniversityExamResultsService,
    private readonly marks: UniversityExamResultMarksService,
  ) {}

  @Post('policies')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Configure the next grading policy version' })
  @ApiResponse({
    status: 201,
    type: UniversityExamGradingPolicyView,
    description: 'Policy version configured',
  })
  @ApiResponse({ status: 409, description: 'Version out of sequence' })
  configurePolicy(
    @Body() dto: ConfigureGradingPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.results.configurePolicy(
      universityAuthorizationContext(req),
      dto,
    );
  }

  @Post('marks')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_RESULT_RECORD')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Enter a versioned mark against a pseudonymous script',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamMarkEntryView,
    description: 'Mark version recorded',
  })
  @ApiResponse({
    status: 409,
    description: 'Policy missing or registration not approved',
  })
  enterMark(@Body() dto: EnterResultMarkDto, @Req() req: RoleScopedRequest) {
    return this.marks.enterMark(universityAuthorizationContext(req), dto);
  }

  @Post('marks/:id/moderation')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_RESULT_MODERATE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a moderation approval for a mark' })
  @ApiResponse({
    status: 201,
    type: UniversityExamResultApprovalView,
    description: 'Moderation approval recorded',
  })
  @ApiResponse({ status: 403, description: 'Separation of duties refused' })
  moderate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveResultMarkDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.results.approveMark(
      universityAuthorizationContext(req),
      id,
      'moderation',
      dto,
    );
  }

  @Post('marks/:id/board')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_RESULT_MODERATE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a board approval for a moderated mark' })
  @ApiResponse({
    status: 201,
    type: UniversityExamResultApprovalView,
    description: 'Board approval recorded',
  })
  @ApiResponse({ status: 403, description: 'Separation of duties refused' })
  @ApiResponse({ status: 409, description: 'Mark not yet moderated' })
  boardApprove(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveResultMarkDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.results.approveMark(
      universityAuthorizationContext(req),
      id,
      'board',
      dto,
    );
  }
}
