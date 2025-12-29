import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Query,
  Request,
} from '@nestjs/common';
import { FeeStructuresService } from './finance/fee-structures.service';
import {
  InvoicesService,
  CreateInvoiceWithItemsDto,
} from './finance/invoices.service';
import { PaymentsService } from './finance/payments.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';

interface AuthenticatedRequest {
  user: {
    sub: string;
  };
}

@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceController {
  constructor(
    private readonly feeService: FeeStructuresService,
    private readonly invoiceService: InvoicesService,
    private readonly paymentService: PaymentsService,
  ) {}

  // Fee Structures
  @Post('fee-structures')
  @Roles(UserRole.ADMIN)
  createFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Body() data: Prisma.fee_structuresUncheckedCreateInput,
  ) {
    return this.feeService.create(req.user.sub, data);
  }

  @Get('fee-structures')
  findAllFeeStructures(
    @Request() req: AuthenticatedRequest,
    @Query('academic_year_id') academicYearId?: string,
  ) {
    return this.feeService.findAll(req.user.sub, academicYearId);
  }

  @Get('fee-structures/:id')
  findOneFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.feeService.findOne(req.user.sub, id);
  }

  @Patch('fee-structures/:id')
  @Roles(UserRole.ADMIN)
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() data: Prisma.fee_structuresUncheckedUpdateInput,
  ) {
    return this.feeService.update(req.user.sub, id, data);
  }

  @Delete('fee-structures/:id')
  @Roles(UserRole.ADMIN)
  removeFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.feeService.remove(req.user.sub, id);
  }

  // Invoices
  @Post('invoices')
  @Roles(UserRole.ADMIN)
  createInvoice(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateInvoiceWithItemsDto,
  ) {
    return this.invoiceService.create(req.user.sub, data);
  }

  @Get('invoices')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.invoiceService.findAll(req.user.sub, studentId, status);
  }

  @Get('invoices/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOneInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.invoiceService.findOne(req.user.sub, id);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getStats(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.getStats(req.user.sub);
  }

  // Payments
  @Post('payments')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  createPayment(
    @Request() req: AuthenticatedRequest,
    @Body() data: Prisma.paymentsUncheckedCreateInput,
  ) {
    return this.paymentService.create(req.user.sub, data);
  }

  @Post('payments/:id/reconcile')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  reconcilePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body('receiptNumber') receiptNumber: string,
  ) {
    return this.paymentService.reconcile(req.user.sub, id, receiptNumber);
  }

  @Get('payments')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllPayments(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
    @Query('status') status?: string,
    @Query('method') method?: string,
  ) {
    return this.paymentService.findAll(req.user.sub, studentId, status, method);
  }

  @Get('payments/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOnePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.paymentService.findOne(req.user.sub, id);
  }
}
