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
  NotFoundException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsOptional,
  IsUUID,
} from 'class-validator';

// ============================================================================
// DTOs
// ============================================================================

class CreateFeeStructureDto {
  @IsNotEmpty() @IsString() name!: string;
  @IsOptional() @IsUUID() academic_year_id?: string;
  @IsOptional() @IsUUID() grade_level_id?: string;
  @IsNotEmpty() @IsNumber() amount!: number;
  @IsOptional() @IsString() fee_type?: string;
  @IsOptional() @IsString() description?: string;
}

class UpdateFeeStructureDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsUUID() academic_year_id?: string;
  @IsOptional() @IsUUID() grade_level_id?: string;
  @IsOptional() @IsNumber() amount?: number;
  @IsOptional() @IsString() fee_type?: string;
  @IsOptional() @IsString() description?: string;
}

class CreateInvoiceDto {
  @IsNotEmpty() @IsUUID() student_id!: string;
  @IsNotEmpty() @IsNumber() amount!: number;
  @IsOptional() @IsString() due_date?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUUID() fee_structure_id?: string;
}

class UpdateInvoiceDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsNumber() paid_amount?: number;
  @IsOptional() @IsString() notes?: string;
}

class RecordPaymentDto {
  @IsNotEmpty() @IsUUID() invoice_id!: string;
  @IsNotEmpty() @IsNumber() amount!: number;
  @IsNotEmpty() @IsString() payment_method!: string;
  @IsOptional() @IsString() transaction_reference?: string;
  @IsOptional() @IsString() notes?: string;
}

class InitiateMpesaPaymentDto {
  @IsNotEmpty() @IsUUID() invoice_id!: string;
  @IsNotEmpty() @IsString() phone_number!: string;
  @IsNotEmpty() @IsNumber() amount!: number;
}

@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@Controller('financial')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialController {
  constructor(private readonly financialService: FinancialService) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  @Post('fee-structures')
  @ApiOperation({ summary: 'Create a fee structure' })
  @Roles('admin', 'bursar')
  createFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Body() body: CreateFeeStructureDto,
  ) {
    if (!req.user?.sub) throw new NotFoundException('User not found');
    return this.financialService.createFeeStructure(
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'List all fee structures' })
  @Roles('admin', 'bursar', 'principal')
  findAllFeeStructures(@Request() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new NotFoundException('User not found');
    return this.financialService.findAllFeeStructures(req.user.sub);
  }

  @Patch('fee-structures/:id')
  @ApiOperation({ summary: 'Update a fee structure' })
  @Roles('admin', 'bursar')
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: UpdateFeeStructureDto,
  ) {
    return this.financialService.updateFeeStructure(
      req.user.sub,
      id,
      body as unknown as Record<string, unknown>,
    );
  }

  @Delete('fee-structures/:id')
  @ApiOperation({ summary: 'Delete a fee structure' })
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
  @ApiOperation({ summary: 'Get fee statistics' })
  @Roles('admin', 'bursar', 'principal')
  getFeeStats(@Request() req: AuthenticatedRequest) {
    return this.financialService.getFeeStats(req.user.sub);
  }

  // ============================================================================
  // INVOICES
  // ============================================================================

  @Post('invoices')
  @ApiOperation({ summary: 'Create an invoice' })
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
  @ApiOperation({ summary: 'List all invoices' })
  @Roles('admin', 'bursar', 'principal', 'parent')
  @UseGuards(ParentChildGuard)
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
  @ApiOperation({ summary: 'Get invoice by ID' })
  @Roles('admin', 'bursar', 'principal', 'parent')
  findOneInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.financialService.findOneInvoice(req.user.sub, id);
  }

  @Patch('invoices/:id')
  @ApiOperation({ summary: 'Update an invoice' })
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
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Record a payment' })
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
  @ApiOperation({ summary: 'List all payments' })
  @Roles('admin', 'bursar', 'principal')
  findAllPayments(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
  ) {
    return this.financialService.findAllPayments(req.user.sub, { studentId });
  }

  @Get('payments/:id/receipt')
  @ApiOperation({ summary: 'Get payment receipt' })
  @Roles('admin', 'bursar', 'principal', 'parent')
  getReceipt(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.financialService.getReceipt(req.user.sub, id);
  }

  // ============================================================================
  // M-PESA
  // ============================================================================

  @Post('mpesa/stk-push')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: 'Initiate M-Pesa STK push payment' })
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
  @ApiOperation({ summary: 'Check M-Pesa payment status by CheckoutRequestID' })
  @Roles('admin', 'bursar', 'parent')
  checkMpesaStatus(
    @Request() req: AuthenticatedRequest,
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    return this.financialService.checkMpesaStatus(
      req.user.tenant_id ?? req.user.sub,
      checkoutRequestId,
    );
  }
}
