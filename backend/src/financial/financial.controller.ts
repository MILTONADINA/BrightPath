import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

// ============================================================================
// DTOs
// ============================================================================

interface CreateFeeStructureDto {
  name: string;
  academic_year_id?: string;
  grade_level_id?: string;
  amount: number;
  fee_type?: string;
  description?: string;
}

type UpdateFeeStructureDto = Partial<CreateFeeStructureDto>;

interface CreateInvoiceDto {
  student_id: string;
  amount: number;
  due_date?: string;
  description?: string;
  fee_structure_id?: string;
}

interface UpdateInvoiceDto {
  status?: string;
  paid_amount?: number;
  notes?: string;
}

interface RecordPaymentDto {
  invoice_id: string;
  amount: number;
  payment_method: string;
  transaction_reference?: string;
  notes?: string;
}

interface InitiateMpesaPaymentDto {
  invoice_id: string;
  phone_number: string;
  amount: number;
}

@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialController {
  constructor(private readonly financialService: FinancialService) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  @Post('fee-structures')
  @Roles('admin', 'bursar')
  createFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Body() body: CreateFeeStructureDto,
  ) {
    if (!req.user?.sub) throw new Error('User not found');
    return this.financialService.createFeeStructure(
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('fee-structures')
  findAllFeeStructures(@Request() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new Error('User not found');
    return this.financialService.findAllFeeStructures(req.user.sub);
  }

  @Patch('fee-structures/:id')
  @Roles('admin', 'bursar')
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: UpdateFeeStructureDto,
  ) {
    return this.financialService.updateFeeStructure(req.user.sub, id, body);
  }

  @Delete('fee-structures/:id')
  @Roles('admin', 'bursar')
  deleteFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.financialService.deleteFeeStructure(req.user.sub, id);
  }

  // ============================================================================
  // STATS
  // ============================================================================

  @Get('stats')
  @Roles('admin', 'bursar', 'principal')
  getFeeStats(@Request() req: AuthenticatedRequest) {
    return this.financialService.getFeeStats(req.user.sub);
  }

  // ============================================================================
  // INVOICES
  // ============================================================================

  @Post('invoices')
  @Roles('admin', 'bursar')
  createInvoice(
    @Request() req: AuthenticatedRequest,
    @Body() body: CreateInvoiceDto,
  ) {
    return this.financialService.createInvoice(
      req.user.sub,
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('invoices')
  findAllInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.financialService.findAllInvoices(req.user.sub, {
      studentId,
      status,
    });
  }

  @Get('invoices/:id')
  findOneInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.financialService.findOneInvoice(req.user.sub, id);
  }

  @Patch('invoices/:id')
  @Roles('admin', 'bursar')
  updateInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: UpdateInvoiceDto,
  ) {
    return this.financialService.updateInvoice(
      req.user.sub,
      id,
      body as unknown as Record<string, unknown>,
    );
  }

  // ============================================================================
  // PAYMENTS
  // ============================================================================

  @Post('payments')
  @Roles('admin', 'bursar')
  recordPayment(
    @Request() req: AuthenticatedRequest,
    @Body() body: RecordPaymentDto,
  ) {
    return this.financialService.recordPayment(
      req.user.sub,
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('payments')
  findAllPayments(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
  ) {
    return this.financialService.findAllPayments(req.user.sub, { studentId });
  }

  @Get('payments/:id/receipt')
  getReceipt(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.financialService.getReceipt(req.user.sub, id);
  }

  // ============================================================================
  // M-PESA
  // ============================================================================

  @Post('mpesa/stk-push')
  @Roles('admin', 'bursar', 'parent')
  initiateMpesaPayment(
    @Request() req: AuthenticatedRequest,
    @Body() body: InitiateMpesaPaymentDto,
  ) {
    return this.financialService.initiateMpesaPayment(
      req.user.sub,
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('mpesa/status/:checkoutRequestId')
  checkMpesaStatus(
    @Request() req: AuthenticatedRequest,
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    return this.financialService.checkMpesaStatus(
      req.user.sub,
      checkoutRequestId,
    );
  }
}
