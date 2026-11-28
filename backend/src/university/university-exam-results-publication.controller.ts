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
import { UniversityExamResultsPublishService } from './university-exam-results-publish.service';
import { UniversityExamResultDecisionsService } from './university-exam-result-decisions.service';
import {
  CorrectResultDto,
  PublishResultDto,
  RecordResultDecisionDto,
} from './dto/university-exam-results.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamResultDecisionView,
  UniversityExamResultVersionView,
} from './dto/university-exam-results-response.dto';

/** FR-017 immutable result publication, corrections and result decisions. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/results')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamResultsPublicationController {
  constructor(
    private readonly publish: UniversityExamResultsPublishService,
    private readonly decisions: UniversityExamResultDecisionsService,
  ) {}

  @Post('marks/:id/publish')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_RESULT_PUBLISH')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish an immutable result version for a mark' })
  @ApiResponse({
    status: 201,
    type: UniversityExamResultVersionView,
    description: 'Result version published',
  })
  @ApiResponse({
    status: 409,
    description: 'Unmoderated, board missing or superseded',
  })
  publishMark(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishResultDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.publish.publish(
      universityAuthorizationContext(req),
      id,
      dto.intent_id,
    );
  }

  @Post('versions/:id/corrections')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_RESULT_PUBLISH')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Supersede a result version with a linked correction',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamResultVersionView,
    description: 'Correction version published',
  })
  @ApiResponse({
    status: 409,
    description: 'Already superseded or approvals missing',
  })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectResultDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.publish.correct(universityAuthorizationContext(req), id, dto);
  }

  @Post('versions/:id/decisions')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_RESULT_PUBLISH')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record a supplementary, retake or deferred decision (not auto-scheduled)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamResultDecisionView,
    description: 'Decision recorded',
  })
  @ApiResponse({ status: 409, description: 'Version superseded' })
  recordDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordResultDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.decisions.recordDecision(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
