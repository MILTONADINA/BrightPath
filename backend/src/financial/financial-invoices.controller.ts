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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { resolveParentScope } from './financial-child-scope.helper';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsDateString,
  IsUUID,
  IsIn,
  Min,
  Max,
} from 'class-validator';
import { PATCHABLE_INVOICE_STATUSES } from '../finance/invoice-status';

// R21-02: the contract is a single scalar `amount`. The service
// (financial-fees.createInvoice → buildInvoiceCreateData) anchors
// total_amount/balance on `amount` and DERIVES academic_year_id server-side
// from the tenant's current academic year — the client never sends a NOT-NULL
// FK that the whitelist pipe would strip (which previously 500'd every call),
// and student_id is validated in-tenant before the create (R9-07 parity).
export class CreateInvoiceDto {
  @IsNotEmpty() @IsUUID() student_id!: string;
  @IsNotEmpty() @IsNumber() @Min(0.01) @Max(10_000_000) amount!: number;
  // @IsDateString → 400 on a non-date instead of an Invalid Date → Prisma 500.
  @IsOptional() @IsDateString() due_date?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUUID() fee_structure_id?: string;
  // R71-03: optional client-supplied idempotency key (a UUID the
  // client/offline-replay mints once per logical "create this invoice" intent).
  // When present the service stamps the new row's PK with it and short-circuits
  // a replay to the already-persisted row — so a retry / double-click / offline
  // re-send can never double-bill the student. Absent it the service still falls
  // back to a natural-key existence check (see buildInvoiceCreateData).
  @IsOptional() @IsUUID() client_request_id?: string;
}

export class UpdateInvoiceDto {
  // status is constrained to PATCHABLE_INVOICE_STATUSES (the canonical vocab
  // MINUS the terminal cancelled/void/refunded states) so a bursar/admin PATCH
  // can never (a) write a free-text status that drops the invoice out of every
  // status-filtered query (R6-33) NOR (b) SET a terminal status here — voiding
  // goes through the dedicated cancel/void endpoints. Mirrors
  // finance/dto/update-invoice.dto.ts. The service ALSO rejects updating FROM a
  // terminal status (invoice-update.helper).
  @IsOptional() @IsIn(PATCHABLE_INVOICE_STATUSES) status?: string;
  // R18-03: the invoices model column is `amount_paid` (Decimal) — NOT
  // `paid_amount` (which lives only on the unrelated payment_installments
  // model). The previous `paid_amount` field was whitelisted into the Prisma
  // `data` and made the whole PATCH throw PrismaClientValidationError (unknown
  // argument) → 500, so the bursar/admin invoice update never persisted.
  @IsOptional() @IsNumber() @Min(0) @Max(10_000_000) amount_paid?: number;
  @IsOptional() @IsString() notes?: string;
}

/**
 * Financial Invoices Controller
 * Handles invoice CRUD operations.
 */
@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@Controller('financial')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialInvoicesController {
  constructor(private readonly financialService: FinancialService) {}

  @Post('invoices')
  @ApiOperation({ summary: 'Create an invoice' })
  @Roles('admin', 'bursar')
  createInvoice(
    @Request() req: AuthenticatedRequest,
    @Body() body: CreateInvoiceDto,
  ) {
    return this.financialService.createInvoice(
      req.user.tenant_id ?? '',
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('invoices')
  @ApiOperation({ summary: 'List all invoices' })
  // R63: 'student' is granted so a logged-in student can read their OWN fees
  // (the Flutter student "Pay fees" flow hit a hard 403 here). The service
  // family-scopes a non-staff caller via resolveParentScope → childStudentIds,
  // which now unions the student's own students.id, so a student sees only their
  // own invoices (never another family's). Mirrors the grades/timetable
  // self-service routes.
  @Roles('admin', 'bursar', 'principal', 'parent', 'student')
  @UseGuards(ParentChildGuard)
  findAllInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.financialService.findAllInvoices(
      req.user.tenant_id ?? '',
      { studentId, status },
      resolveParentScope(req),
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
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.financialService.findOneInvoice(
      req.user.tenant_id ?? '',
      id,
      resolveParentScope(req),
    );
  }

  @Patch('invoices/:id')
  @ApiOperation({ summary: 'Update an invoice' })
  @Roles('admin', 'bursar')
  updateInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateInvoiceDto,
  ) {
    return this.financialService.updateInvoice(
      req.user.tenant_id ?? '',
      id,
      body as unknown as Record<string, unknown>,
    );
  }
}
