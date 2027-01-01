import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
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
import { PrismaService } from '../prisma/prisma.service';
import { ACADEMIC_PUBLICATION_THROTTLES } from './academic-publication-access';
import {
  admitAcademicOperation,
  type AcademicPublicationRequest,
} from './academic-publication-actor.helper';
import { GradeCorrectionService } from './grade-correction.service';
import { GradePublicationService } from './grade-publication.service';
import {
  AcademicPublicationCorrectGradeDto,
  AcademicPublicationPublishGradeDto,
  AcademicPublicationWithdrawGradeDto,
} from './dto/academic-publication-grade-publication.dto';
import { AcademicPublicationReviewVersionDto } from './dto/academic-publication-review-queue.dto';

/** Publish, correct and withdraw grade versions (feature 01). */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ACADEMIC.CAPABILITY.NOT_GRANTED' })
@Controller('academic-publication/grades')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AcademicPublicationPublicationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publications: GradePublicationService,
    private readonly corrections: GradeCorrectionService,
  ) {}

  @Post(':versionId/publication')
  @AcademicReplay(OPS.GRADE_PUBLISH)
  @SchoolCapability('BP-GRADE-PUBLISH-001')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary:
      'Publish one approved version to authorized staff (BP-GRADE-PUBLISH-001)',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationReviewVersionDto,
    description: 'Published version',
  })
  @ApiResponse({ status: 422, description: 'GRADE.PUBLICATION.NOT_APPROVED' })
  @ApiResponse({ status: 409, description: 'GRADE.VERSION.STALE_BASE' })
  async publish(
    @Req() req: AcademicPublicationRequest,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: AcademicPublicationPublishGradeDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_PUBLISH,
    );
    return this.publications.publish(actor, versionId, dto);
  }

  @Post(':versionId/corrections')
  @AcademicReplay(OPS.GRADE_CORRECT)
  @SchoolCapability('BP-GRADE-CORRECT-001')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.correction)
  @ApiOperation({
    summary: 'Append a reasoned correction (BP-GRADE-CORRECT-001)',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationReviewVersionDto,
    description: 'Submitted correction version',
  })
  @ApiResponse({
    status: 409,
    description: 'GRADE.VERSION.STALE_BASE (both versions kept)',
  })
  async correct(
    @Req() req: AcademicPublicationRequest,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: AcademicPublicationCorrectGradeDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_CORRECT,
    );
    return this.corrections.correct(actor, versionId, dto);
  }

  @Post(':versionId/withdrawal')
  @AcademicReplay(OPS.GRADE_WITHDRAW)
  @SchoolCapability('BP-GRADE-WITHDRAW-001')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary:
      'Withdraw a published grade from the current projection (BP-GRADE-WITHDRAW-001)',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationReviewVersionDto,
    description: 'Withdrawn version (history retained)',
  })
  @ApiResponse({ status: 409, description: 'GRADE.VERSION.INVALID_TRANSITION' })
  async withdraw(
    @Req() req: AcademicPublicationRequest,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: AcademicPublicationWithdrawGradeDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_WITHDRAW,
    );
    return this.publications.withdraw(actor, versionId, dto);
  }
}
