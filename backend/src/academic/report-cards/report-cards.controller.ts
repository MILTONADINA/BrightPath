import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { ReportCardsService } from './report-cards.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import { LearnerGradeChannelClosedGuard } from '../../grades/learner-grade-channel.guard';
import { QueueService } from '../../queues/queue.service';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../../entitlements/feature-entitlement.guard';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertReportCardClassAccess,
  assertReportCardStudentAccess,
} from './report-card-class-authz.helper';
import { requireTenantId } from '../../common/require-tenant-id';
import { setDownloadHeaders } from '../../common/security-content/download-headers.helper';
const REPORT_CARD_STAFF_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;
@ApiTags('Report Cards')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('report-cards')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportCardsController {
  constructor(
    private readonly reportCardsService: ReportCardsService,
    private readonly queueService: QueueService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('student/:studentId')
  // Each call synchronously renders a PDF (CPU-heavy): cap to 10/min per caller
  // on top of the global limit. Keyed to the configured 'long' throttler.
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Generate report card for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({
    name: 'termId',
    required: true,
    description: 'Term ID for the report card',
  })
  @ApiResponse({ status: 200, description: 'PDF report card file' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student or term not found' })
  @Roles(...REPORT_CARD_STAFF_ROLES, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  async generateReportCard(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('termId', ParseUUIDPipe) termId: string,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    await assertReportCardStudentAccess(
      this.prisma,
      tenantId,
      studentId,
      termId,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
    const pdfBuffer = await this.reportCardsService.generateReportCard(
      studentId,
      termId,
      tenantId,
    );

    setDownloadHeaders(res, {
      contentType: 'application/pdf',
      filename: `report-card-${studentId}.pdf`,
      contentLength: pdfBuffer.length,
    });
    res.end(pdfBuffer);
  }

  @Get('class/:classId/bulk')
  // Enqueues a whole-class PDF job per call: cap per caller like the single
  // route so repeated GETs cannot flood the queue with duplicate jobs.
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @UseGuards(FeatureEntitlementGuard)
  @RequireEntitlement('custom_reports')
  @ApiOperation({ summary: 'Generate bulk report cards for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiQuery({
    name: 'termId',
    required: true,
    description: 'Term ID for report cards',
  })
  @ApiResponse({ status: 200, description: 'Bulk generation job started' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async generateBulkReportCards(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query('termId', ParseUUIDPipe) termId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = req.user.sub;
    const tenantId = requireTenantId(req.user.tenant_id);

    await assertReportCardClassAccess(
      this.prisma,
      tenantId,
      classId,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
      termId,
    );

    // FR-001: no domain write owns this job (a read-only GET that only starts
    // generation), so there is no transaction to share; standalone enqueue.
    const job = await this.queueService.generateBulkReportCards({
      classId,
      termId,
      tenantId,
      userId,
    });
    return { message: 'Bulk report generation started', jobId: job.id };
  }
}
