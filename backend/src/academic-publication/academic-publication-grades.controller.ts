import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { AcademicReplay } from './academic-replay.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import { ACADEMIC_PUBLICATION_THROTTLES } from './academic-publication-access';
import {
  admitAcademicOperation,
  type AcademicPublicationRequest,
} from './academic-publication-actor.helper';
import { readGradeDraftCohort } from './grade-draft-cohort.helper';
import { GradeDraftService } from './grade-draft.service';
import { GradeSubmissionService } from './grade-submission.service';
import { AcademicPublicationSaveGradeDraftDto } from './dto/academic-publication-grade-draft.dto';
import { AcademicPublicationSubmitGradesDto } from './dto/academic-publication-grade-submit.dto';
import { AcademicPublicationGradeCohortDto } from './dto/academic-publication-grade-cohort.dto';
import { AcademicPublicationIntentVersionsDto } from './dto/academic-publication-grade-response.dto';
import { AcademicPublicationReviewVersionDto } from './dto/academic-publication-review-queue.dto';

/** Draft, submit, moderate and decide grade versions (feature 01). */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'ACADEMIC.CAPABILITY.NOT_GRANTED or not assigned',
})
@Controller('academic-publication/grades')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AcademicPublicationGradesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly drafts: GradeDraftService,
    private readonly submissions: GradeSubmissionService,
  ) {}

  @Get('drafts/:assessmentId/cohort')
  @SchoolCapability('BP-GRADE-DRAFT-001')
  @ApiOperation({
    summary:
      'Roster and newest version per learner for one assessment (BP-GRADE-DRAFT-001 supporting read, INV-AUTHZ-046)',
  })
  @ProjectedResponse(AcademicPublicationGradeCohortDto, {
    description:
      "At most 100 learners (truncated: true when the roster is larger), the exact maximum and each listed learner's newest version",
  })
  @ApiResponse({ status: 404, description: 'GRADE.ASSESSMENT.NOT_FOUND' })
  async draftCohort(
    @Req() req: AcademicPublicationRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_DRAFT_COHORT_READ,
    );
    return readGradeDraftCohort(this.prisma, actor, assessmentId);
  }

  @Put('drafts/:assessmentId/:learnerId')
  @AcademicReplay(OPS.GRADE_DRAFT_SAVE)
  @SchoolCapability('BP-GRADE-DRAFT-001')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.draft)
  @ApiOperation({
    summary: 'Save one grade draft as a new version (BP-GRADE-DRAFT-001)',
  })
  @ApiResponse({
    status: 200,
    type: AcademicPublicationReviewVersionDto,
    description: 'Draft version (or the original on replay)',
  })
  @ApiResponse({
    status: 409,
    description:
      'GRADE.VERSION.STALE_BASE, GRADE.SCALE.CHANGED, ACADEMIC.POLICY.NOT_SIGNED',
  })
  @ApiResponse({ status: 422, description: 'GRADE.VALUE.OUT_OF_RANGE' })
  async saveDraft(
    @Req() req: AcademicPublicationRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Param('learnerId', ParseUUIDPipe) learnerId: string,
    @Body() dto: AcademicPublicationSaveGradeDraftDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_DRAFT_SAVE,
    );
    return this.drafts.saveDraft(actor, assessmentId, learnerId, dto);
  }

  @Post('submissions')
  @AcademicReplay(OPS.GRADE_SUBMIT)
  @SchoolCapability('BP-GRADE-SUBMIT-001')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary: 'Submit a complete cohort of drafts (BP-GRADE-SUBMIT-001)',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationIntentVersionsDto,
    description: 'Submitted versions (or the original on replay)',
  })
  @ApiResponse({ status: 409, description: 'GRADE.VERSION.STALE_BASE' })
  @ApiResponse({ status: 422, description: 'GRADE.SUBMISSION.INCOMPLETE' })
  async submit(
    @Req() req: AcademicPublicationRequest,
    @Body() dto: AcademicPublicationSubmitGradesDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_SUBMIT,
    );
    return this.submissions.submit(actor, dto);
  }
}
