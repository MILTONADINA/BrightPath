import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { GradeStatisticsQueryDto } from './dto/grades-query.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { PrismaService } from '../prisma/prisma.service';
import { assertReportCardStudentAccess } from '../academic/report-cards/report-card-class-authz.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { ApiAssessmentReadUnavailable } from '../assessments/assessment-delete-responses.decorator';
import { Feature90UnofficialTranscriptResponseDto } from './dto/feature90-unofficial-transcript.dto';

/**
 * Grades Reports Controller (split from GradesWorkflowController)
 * Handles read-only derived academic output: report cards, transcripts, stats.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesReportsController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly prisma: PrismaService,
  ) {}

  // ============ REPORTS ============

  @Get('report-card/:studentId')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Generate a report card for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({ name: 'termId', required: true })
  async getReportCard(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('termId') termId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    if (!termId)
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_REQUIRED,
        'Term ID is required for Report Card',
      );
    await assertReportCardStudentAccess(
      this.prisma,
      tenantId,
      studentId,
      termId,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
    return this.gradesService.generateReportCard(studentId, termId, tenantId);
  }

  @Get('transcript/:studentId')
  @ApiAssessmentReadUnavailable()
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({
    summary: 'Unofficial interim transcript projection (not an official artifact)',
    description:
      'Labelled authenticity=unofficial, scope=interim with labels.as_of; carries no seal or issuance reference. Official transcripts come only from signed issuance.',
  })
  @ApiOkResponse({ type: Feature90UnofficialTranscriptResponseDto, description: 'Unofficial interim projection with labels' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getTranscript(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.generateTranscript(studentId, tenantId, {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles ?? [],
    });
  }

  @Get('statistics')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary:
      'Get grade statistics (distribution, averages) for a class/subject/assessment',
  })
  getGradeStatistics(
    @Query() query: GradeStatisticsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.getGradeStatistics(
      tenantId,
      query.classId ?? '',
      query.subjectId ?? '',
      query.assessmentId ?? '',
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
    );
  }
}
