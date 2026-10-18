import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { InvoicesService } from './invoices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { FinanceUpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesQueryDto } from './dto/invoices-query.dto';
import { FinanceSummaryQueryDto } from './dto/finance-summary-query.dto';
import {
  ApiFinanceStats,
  ApiFinanceSummaryStats,
} from './finance-stats-docs.decorator';
import { ApiFinanceInvoiceList } from './finance-list-docs.decorator';

const SUMMARY_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PLATFORM_ADMIN,
] as const;

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceInvoicesController {
  constructor(private readonly invoiceService: InvoicesService) {}
  @Post('invoices')
  @ApiOperation({ summary: 'Create an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  createInvoice(
    @Request() req: RoleScopedRequest,
    @Body() data: CreateInvoiceWithItemsDto,
  ) {
    return this.invoiceService.create(req.user.sub, data, {
      authorizedRoleRows: req.authorizedRoleRows,
      capabilityRoles: [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR],
    });
  }
  @Get('invoices')
  @ApiFinanceInvoiceList()
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  findAllInvoices(
    @Request() req: RoleScopedRequest,
    @Query() query: InvoicesQueryDto,
  ) {
    const filters = {
      startDate: query.start_date,
      endDate: query.end_date,
      termId: query.term_id,
    };

    return this.invoiceService.findAll(
      req.user.sub,
      query.student_id,
      query.status,
      filters,
      { limit: query.limit ?? 25, after: query.after },
      req.organizationScope,
    );
  }

  @Get('invoices/recent')
  @ApiOperation({ summary: 'Get recent invoices' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getRecentInvoices(
    @Request() req: RoleScopedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.invoiceService.findRecent(
      req.user.sub,
      Number(limit) || 10, // justified: bounded recent-row query limit, not money.
      req.organizationScope,
    );
  }

  @Get('invoices/:id')
  @ApiOperation({ summary: 'Get an invoice by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  findOneInvoice(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invoiceService.findOne(req.user.sub, id, req.organizationScope);
  }

  @Patch('invoices/:id')
  @ApiOperation({ summary: 'Update an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  updateInvoice(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: FinanceUpdateInvoiceDto,
  ) {
    return this.invoiceService.update(
      req.user.sub,
      id,
      data,
      req.organizationScope,
    );
  }

  @Get('stats')
  @ApiFinanceStats('Get financial statistics')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PRINCIPAL)
  getStats(@Request() req: RoleScopedRequest) {
    return this.invoiceService.getStats(
      req.user.sub,
      {},
      req.organizationScope,
    );
  }

  @Get('summary')
  @ApiFinanceStats('Get financial summary')
  @Roles(...SUMMARY_ROLES)
  getSummary(
    @Request() req: RoleScopedRequest,
    @Query() query: FinanceSummaryQueryDto = {},
  ) {
    const scoped = query.organizationId || query.startDate || query.endDate;
    return scoped
      ? this.invoiceService.getStats(req.user.sub, query, req.organizationScope)
      : this.invoiceService.getStats(req.user.sub, {}, req.organizationScope);
  }

  @Get('summary-stats')
  @ApiFinanceSummaryStats()
  @Roles(...SUMMARY_ROLES)
  getSummaryStats(@Request() req: RoleScopedRequest) {
    return this.invoiceService.getSummaryStats(
      req.user.sub,
      req.organizationScope,
    );
  }
}
