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
import { GradeReviewService } from './grade-review.service';
import {
  AcademicPublicationDecideGradeDto,
  AcademicPublicationModerateGradeDto,
} from './dto/academic-publication-grade-review.dto';
import { AcademicPublicationReviewVersionDto } from './dto/academic-publication-review-queue.dto';

/** Moderate and decide grade versions under separation of duties (feature 01). */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'ACADEMIC.CAPABILITY.NOT_GRANTED or not assigned',
})
@Controller('academic-publication/grades')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AcademicPublicationReviewsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reviews: GradeReviewService,
  ) {}

  @Post(':versionId/moderation')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary: 'Record one moderation outcome (BP-GRADE-MODERATE-001)',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationReviewVersionDto,
    description: 'Moderated or returned version',
  })
  @ApiResponse({
    status: 403,
    description: 'GRADE.REVIEW.CONFLICT or GRADE.STAGE.DISABLED',
  })
  @ApiResponse({
    status: 409,
    description: 'GRADE.VERSION.STALE_BASE or GRADE.REVIEW.DUPLICATE',
  })
  async moderate(
    @Req() req: AcademicPublicationRequest,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: AcademicPublicationModerateGradeDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_MODERATE,
    );
    return this.reviews.moderate(actor, versionId, dto);
  }

  @Post(':versionId/decision')
  @AcademicReplay(OPS.GRADE_DECIDE)
  @SchoolCapability('BP-GRADE-APPROVE-001')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary: 'Approve or reject one version (BP-GRADE-APPROVE-001)',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationReviewVersionDto,
    description: 'Approved or rejected version',
  })
  @ApiResponse({
    status: 403,
    description: 'GRADE.APPROVAL.SELF_FORBIDDEN or GRADE.REVIEW.CONFLICT',
  })
  @ApiResponse({
    status: 409,
    description: 'GRADE.REVIEW.DUPLICATE or GRADE.VERSION.STALE_BASE',
  })
  async decide(
    @Req() req: AcademicPublicationRequest,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: AcademicPublicationDecideGradeDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_DECIDE,
    );
    return this.reviews.decide(actor, versionId, dto);
  }
}
