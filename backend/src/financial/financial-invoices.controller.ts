import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  UseGuards,
  Request,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { resolveParentScope } from './financial-child-scope.helper';
import { CreateInvoiceDto, UpdateInvoiceDto } from './financial-invoice.dto';
import { FinancialInvoiceListQueryDto } from './financial-list-query.dto';
import { FinancialInvoicePageResponseDto } from './financial-ledger-response.dto';
import { requireTenantId } from '../common/require-tenant-id';

// Preserve the established import surface while keeping DTOs visible to gate
// [42]'s *.dto.ts walker (INV-CONTRACT-007 / INV-VERIFY-001).
export { CreateInvoiceDto, UpdateInvoiceDto } from './financial-invoice.dto';

/**
 * Financial Invoices Controller
 * Handles invoice CRUD operations.
 */
@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('financial')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialInvoicesController {
  constructor(private readonly financialService: FinancialService) {}

  @Post('invoices')
  @ApiOperation({ summary: 'Create an invoice' })
  @Roles('admin', 'bursar')
  createInvoice(
    @Request() req: RoleScopedRequest,
    @Body() body: CreateInvoiceDto,
  ) {
    return this.financialService.createInvoice(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      body as unknown as Record<string, unknown>,
      req.organizationScope,
    );
  }

  @Get('invoices')
  @ApiOperation({ summary: 'List invoices' })
  @ApiOkResponse({ type: FinancialInvoicePageResponseDto })
  // R63: 'student' is granted so a logged-in student can read their OWN fees
  // (the Flutter student "Pay fees" flow hit a hard 403 here). The service
  // family-scopes a non-staff caller via resolveParentScope → childStudentIds,
  // which now unions the student's own students.id, so a student sees only their
  // own invoices (never another family's). Mirrors the grades/timetable
  // self-service routes.
  @Roles('admin', 'bursar', 'principal', 'parent', 'student')
  @UseGuards(ParentChildGuard)
  findAllInvoices(
    @Request() req: RoleScopedRequest,
    @Query() query: FinancialInvoiceListQueryDto,
  ) {
    return this.financialService.findAllInvoices(
      requireTenantId(req.user.tenant_id),
      { ...query },
      resolveParentScope(req),
      req.organizationScope,
    );
  }

  @Get('invoices/:id')
  @ApiOperation({ summary: 'Get invoice by ID' })
  // R63: 'student' added for self-service parity with the list route. The
  // service (findOneInvoice) family-scopes a non-staff caller via
  // resolveParentScope → childStudentIds and returns the SAME null as not-found
  // for an invoice outside the caller's family, so this is not an IDOR oracle.
  @Roles('admin', 'bursar', 'principal', 'parent', 'student')
  findOneInvoice(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.financialService.findOneInvoice(
      requireTenantId(req.user.tenant_id),
      id,
      resolveParentScope(req),
      req.organizationScope,
    );
  }

  @Patch('invoices/:id')
  @ApiOperation({ summary: 'Update an invoice' })
  @Roles('admin', 'bursar')
  updateInvoice(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateInvoiceDto,
  ) {
    return this.financialService.updateInvoice(
      requireTenantId(req.user.tenant_id),
      id,
      body as unknown as Record<string, unknown>,
      req.organizationScope,
    );
  }
}
