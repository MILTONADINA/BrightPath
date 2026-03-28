import {
  Controller,
  Get,
  Param,
  Query,
  Res,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response, Request } from 'express';
import { ReportCardsService } from './report-cards.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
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

  @Get('student/:studentId')
  @ApiOperation({ summary: 'Generate report card for a student' })
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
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
