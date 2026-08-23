import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { Response } from 'express';
import { buildFinanceReportWorkbook } from './finance-report-workbook.helper';
import { loadCompleteFinanceReportData } from './finance-report-data.helper';
import { FinanceReportExportQueryDto } from './dto/finance-report-export-query.dto';
import { tenantLocalDateInstantRange } from '../common/tenant-timezone.util';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('reports/export')
  @ApiOperation({ summary: 'Export financial report as Excel' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async exportReport(
    @Request() req: AuthenticatedRequest,
    @Res() res: Response,
    @Query() query: FinanceReportExportQueryDto = {},
  ) {
    const userId = req.user.sub;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant not found');

    const { start_date: startDate, end_date: endDate } = query;
    let dateFilter: { gte?: Date; lt?: Date } | undefined;
    if (startDate || endDate) {
      try {
        dateFilter = await tenantLocalDateInstantRange(
          this.prisma,
          tenantId,
          startDate,
          endDate,
        );
      } catch (error) {
        if (error instanceof RangeError) {
          throw new BadRequestException(error.message);
        }
        throw error;
      }
    }

    const { invoices, payments } = await loadCompleteFinanceReportData(
      this.prisma,
      tenantId,
      dateFilter,
    );

    const workbook = buildFinanceReportWorkbook(invoices, payments);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=finance_report_${Date.now()}.xlsx`,
    );
    await workbook.xlsx.write(res);
    res.end();
  }
}
