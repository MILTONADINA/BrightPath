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
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { FinanceUpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesQueryDto } from './dto/invoices-query.dto';
import { FinanceSummaryQueryDto } from './dto/finance-summary-query.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceInvoicesController {
  constructor(private readonly invoiceService: InvoicesService) {}

  @Post('invoices')
  @ApiOperation({ summary: 'Create an invoice' })
  @Roles(UserRole.ADMIN)
  createInvoice(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateInvoiceWithItemsDto,
  ) {
    return this.invoiceService.create(req.user.sub, data);
  }

  @Get('invoices')
  @ApiOperation({ summary: 'List all invoices' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllInvoices(
    @Request() req: AuthenticatedRequest,
    @Query() query: InvoicesQueryDto,
  ) {
    const filters = {
      startDate: query.start_date,
      endDate: query.end_date,
      termId: query.term_id,
    };

    // Direct callers created before the paginated HTTP contract may omit the
    // pagination fields entirely. The validation pipe supplies the default
    // limit for real requests, so every HTTP list request takes this branch.
    if (query.limit !== undefined || query.after !== undefined) {
      return this.invoiceService.findAll(
        req.user.sub,
        query.student_id,
        query.status,
        filters,
        { limit: query.limit ?? 25, after: query.after },
      );
    }

    return this.invoiceService.findAll(
      req.user.sub,
      query.student_id,
      query.status,
      filters,
    );
  }

  // Specific routes MUST come before :id to avoid matching 'recent' as an ID
  @Get('invoices/recent')
  @ApiOperation({ summary: 'Get recent invoices' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRecentInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.invoiceService.findRecent(req.user.sub, Number(limit) || 10);
  }

  @Get('invoices/unpaid')
  @ApiOperation({ summary: 'Get unpaid invoices' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getUnpaidInvoices(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.findUnpaid(req.user.sub);
  }

  @Get('invoices/:id')
  @ApiOperation({ summary: 'Get an invoice by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOneInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invoiceService.findOne(req.user.sub, id);
  }

  @Patch('invoices/:id')
  @ApiOperation({ summary: 'Update an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  updateInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: FinanceUpdateInvoiceDto,
  ) {
    return this.invoiceService.update(req.user.sub, id, data);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get financial statistics' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PRINCIPAL)
  getStats(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.getStats(req.user.sub);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Get financial summary' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN)
  getSummary(
    @Request() req: AuthenticatedRequest,
    @Query() query: FinanceSummaryQueryDto = {},
  ) {
    const scoped = query.organizationId || query.startDate || query.endDate;
    return scoped
      ? this.invoiceService.getStats(req.user.sub, query)
      : this.invoiceService.getStats(req.user.sub);
  }

  @Get('summary-stats')
  @ApiOperation({
    summary: 'Dashboard summary stats (FinanceSummaryStats shape)',
  })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN)
  getSummaryStats(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.getSummaryStats(req.user.sub);
  }
}
