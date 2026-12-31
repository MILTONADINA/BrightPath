import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BulkInvoiceGrantGuard } from './fee-money.guard';
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
import { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import { InvoiceExportQueryDto } from './dto/invoice-export-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

/**
 * Invoice operations (export/bulk/pdf-data).
 *
 * Registered BEFORE FinanceInvoicesController in finance.module so the static
 * GET invoices/export route is matched ahead of GET invoices/:id (which would
 * otherwise capture "export" as an id and 400 via ParseUUIDPipe).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard)
export class FinanceInvoiceOpsController {
  constructor(private readonly ops: FinanceInvoiceOpsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get('invoices/export')
  @UseGuards(RolesGuard)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Invoice rows for CSV export' })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  exportInvoices(
    @Req() req: RoleScopedRequest,
    @Query() q: InvoiceExportQueryDto,
  ) {
    return this.ops.exportInvoices(
      this.sub(req),
      q.fromDate,
      q.toDate,
      req.organizationScope,
    );
  }

  @Post('invoices/bulk')
  @UseGuards(BulkInvoiceGrantGuard)
  @ApiOperation({ summary: 'Bulk-generate invoices from fee structures' })
  bulkInvoices(@Req() req: RoleScopedRequest, @Body() dto: BulkInvoiceDto) {
    return this.ops.bulkGenerate(this.sub(req), dto, Date.now(), undefined, {
      tenantId: requireTenantId(req.user?.tenant_id),
      scope: req.organizationScope ?? {
        tenantWide: false,
        organizationIds: [],
      },
    });
  }

  @Get('invoices/:id/pdf-data')
  @UseGuards(RolesGuard)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Invoice payload for PDF rendering' })
  @ApiParam({ name: 'id', format: 'uuid' })
  pdfData(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ops.getPdfData(this.sub(req), id, req.organizationScope);
  }
}
