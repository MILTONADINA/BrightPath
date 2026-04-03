import {
  Controller,
  Get,
  Param,
  Query,
  Res,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { Response, Request } from 'express';
import { ReportCardsService } from './report-cards.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import { QueueService } from '../../queues/queue.service';

@ApiTags('Report Cards')
@ApiBearerAuth('supabase-jwt')
@Controller('report-cards')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportCardsController {
  constructor(
    private readonly reportCardsService: ReportCardsService,
    private readonly queueService: QueueService,
  ) {}

  @ApiOperation({ summary: 'Get student report card PDF' })
  @ApiResponse({ status: 200, description: 'Get student report card PDF' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Not found' })
  @Get('student/:studentId')
  @ApiOperation({ summary: 'Generate report card for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({ name: 'termId', required: true, description: 'Term ID for the report card' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'PDF report card file' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student or term not found' })
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  async generateReportCard(
    @Param('studentId') studentId: string,
    @Query('termId') termId: string,
    @Query('tenantId') tenantId: string,
    @Req() _req: Request,
    @Res() res: Response,
  ) {
    // For single report, generate synchronously and stream back
    const pdfBuffer = await this.reportCardsService.generateReportCard(
      studentId,
      termId,
      tenantId,
    );

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=report-card-${studentId}.pdf`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }

  @Get('class/:classId/bulk')
  @ApiOperation({ summary: 'Generate bulk report cards for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiQuery({ name: 'termId', required: true, description: 'Term ID for report cards' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'Bulk generation job started' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
  )
  async generateBulkReportCards(
    @Param('classId') classId: string,
    @Query('termId') termId: string,
    @Query('tenantId') tenantId: string,
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;

    // For bulk reports, offload to queue via QueueService
    const job = await this.queueService.generateBulkReportCards({
      classId,
      termId,
      tenantId,
      userId,
    });

    return {
      message: 'Bulk report generation started',
      jobId: job.id,
    };
  }
}
