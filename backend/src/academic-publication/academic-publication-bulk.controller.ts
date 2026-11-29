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
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACADEMIC_PUBLICATION_STAFF_ROLES,
  ACADEMIC_PUBLICATION_THROTTLES,
} from './academic-publication-access';
import {
  admitAcademicOperation,
  type AcademicPublicationRequest,
} from './academic-publication-actor.helper';
import {
  assertStageEnabled,
  loadSignedAcademicPolicy,
} from './academic-publication-policy.helper';
import { GradeBulkDraftService } from './grade-bulk-draft.service';
import {
  AcademicPublicationAttendanceBulkMarkDto,
  AcademicPublicationBulkDraftConfirmDto,
  AcademicPublicationBulkDraftPreviewDto,
} from './dto/academic-publication-bulk.dto';
import {
  AcademicPublicationBulkPreviewDto,
  AcademicPublicationIntentVersionsDto,
} from './dto/academic-publication-grade-response.dto';

/**
 * Bulk operations of feature 01 (BP-ATTENDANCE-BULK-001, BP-GRADE-BULK-DRAFT-001).
 * FIRST_SCHOOL_PORTAL_V1 denies all three at the server (FR-013, FR-015):
 * admission answers RELEASE.OPERATION.DISABLED before any domain read.
 */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ACADEMIC.CAPABILITY.NOT_GRANTED' })
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED (profile-denied)',
})
@Controller('academic-publication')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...ACADEMIC_PUBLICATION_STAFF_ROLES)
export class AcademicPublicationBulkController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bulkDrafts: GradeBulkDraftService,
  ) {}

  @Post('grades/drafts/:assessmentId/bulk-transform/preview')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary:
      'Preview exact before/after values of a bulk draft change (disabled)',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationBulkPreviewDto,
    description: 'Preview with digest',
  })
  async preview(
    @Req() req: AcademicPublicationRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Body() dto: AcademicPublicationBulkDraftPreviewDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_BULK_DRAFT_PREVIEW,
    );
    return this.bulkDrafts.preview(actor, assessmentId, dto);
  }

  @Post('grades/drafts/:assessmentId/bulk-transform')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({ summary: 'Confirm a previewed bulk draft change (disabled)' })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationIntentVersionsDto,
    description: 'Draft versions appended',
  })
  @ApiResponse({ status: 409, description: 'GRADE.BULK.PREVIEW_STALE' })
  async confirm(
    @Req() req: AcademicPublicationRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Body() dto: AcademicPublicationBulkDraftConfirmDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_BULK_DRAFT_CONFIRM,
    );
    return this.bulkDrafts.confirm(actor, assessmentId, dto);
  }

  @Post('attendance/sessions/:sessionId/bulk-mark')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary: 'Apply one status to remaining unmarked learners (disabled)',
  })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  async bulkMark(
    @Req() req: AcademicPublicationRequest,
    @Param('sessionId', ParseUUIDPipe) _sessionId: string,
    @Body() _dto: AcademicPublicationAttendanceBulkMarkDto,
  ): Promise<never> {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.ATTENDANCE_BULK_MARK,
    );
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);
    assertStageEnabled(policy.bulkAttendanceEnabled, 'bulk attendance');
    // The roster/commit tables belong to BP-ATTENDANCE-COMMIT-001; until that
    // owner exposes a scoped "remaining unmarked" commit, the effect stays off.
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled',
    );
  }
}
