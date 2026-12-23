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
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
import { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import { InvoiceExportQueryDto } from './dto/invoice-export-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { StaffStatementRead } from './finance-staff-read.decorator';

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
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceInvoiceOpsController {
  constructor(private readonly ops: FinanceInvoiceOpsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get('invoices/export')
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
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Bulk-generate invoices from fee structures' })
  bulkInvoices(@Req() req: RoleScopedRequest, @Body() dto: BulkInvoiceDto) {
    return this.ops.bulkGenerate(
      this.sub(req),
      dto,
      Date.now(),
      req.authorizedRoleRows,
    );
  }

  @Get('invoices/:id/pdf-data')
  @UseGuards(SchoolCapabilityGuard)
  @StaffStatementRead()
  @ApiOperation({ summary: 'Invoice payload for PDF rendering' })
  @ApiParam({ name: 'id', format: 'uuid' })
  pdfData(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ops.getPdfData(this.sub(req), id, req.organizationScope);
  }
}
