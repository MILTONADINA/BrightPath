import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  Res,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { Response } from 'express';
import { buildFinanceReportWorkbook } from './finance-report-workbook.helper';
import { loadCompleteFinanceReportData } from './finance-report-data.helper';
import { FinanceReportExportQueryDto } from './dto/finance-report-export-query.dto';
import { tenantLocalDateInstantRange } from '../common/tenant-timezone.util';
import { InvoicesService } from './invoices.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceTermReportQueryDto } from './dto/finance-student-pagination-query.dto';
import { TermFinancialReportResponseDto } from './dto/finance-paged-response.dto';
import { requireActorId } from '../common/require-actor-id';
import { setDownloadHeaders } from '../common/security-content/download-headers.helper';

const REPORT_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
] as const;

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReportsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invoices: InvoicesService,
  ) {}

  @Get('reports/by-term')
  @Roles(...REPORT_ROLES)
  @ApiOperation({ summary: 'Paginated financial report for a term' })
  @ApiOkResponse({ type: TermFinancialReportResponseDto })
  reportByTerm(
    @Request() req: RoleScopedRequest,
    @Query() query: FinanceTermReportQueryDto,
  ) {
    return this.invoices.getReportByTerm(
      requireActorId(req.user?.sub),
      query.termId,
      req.organizationScope,
      { limit: query.limit ?? 100, after: query.after },
    );
  }

  @Get('reports/export')
  @ApiOperation({ summary: 'Export financial report as Excel' })
  @Roles(...REPORT_ROLES)
  async exportReport(
    @Request() req: RoleScopedRequest,
    @Res() res: Response,
    @Query() query: FinanceReportExportQueryDto = {},
  ) {
    const userId = requireActorId(req.user?.sub);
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
      req.organizationScope,
    );

    const workbook = buildFinanceReportWorkbook(invoices, payments);

    setDownloadHeaders(res, {
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `finance_report_${Date.now()}.xlsx`,
    });
    await workbook.xlsx.write(res);
    res.end();
  }
}
