import {
  Controller,
  Get,
  Post,
  Patch,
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
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { CreatePendingPaymentDto } from './dto/create-pending-payment.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { FinanceAdjustmentsCorrectionResponseDto } from '../finance-adjustments/dto/finance-adjustments-correction.dto';
import {
  LegacyPaymentEditDisposition,
  LegacyPaymentEditDocs,
} from './payment-edit-disposition.helper';
import { PaymentsExportQueryDto } from './dto/payments-export-query.dto';
import { PaymentsExportQueryService } from './payments-export-query.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaymentExportPageResponseDto } from './dto/finance-paged-response.dto';
import { actorId, actorTenant, tenantArg } from './finance-route-args.helper';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';
const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentsExtraController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly extra: FinancePaymentsExtraService,
    private readonly paymentExports: PaymentsExportQueryService,
    private readonly paymentEdits: LegacyPaymentEditDisposition,
  ) {}
  @Get('payments/unreconciled')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Payments not yet reconciled (status != completed)',
  })
  unreconciledPayments(
    @Req() req: RoleScopedRequest,
    @Query() query: PaginationQueryDto = {},
  ) {
    return this.payments.findUnmatched(
      actorId(req),
      { limit: query.limit ?? 100, after: query.after },
      req.organizationScope,
    );
  }
  @Get('payments/export-page')
  @AdmitsSchoolGrant('finance.export.generate')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List a complete, cursor-paginated payment export' })
  @ApiOkResponse({ type: PaymentExportPageResponseDto })
  exportPaymentsPage(
    @Req() req: RoleScopedRequest,
    @Query() query: PaymentsExportQueryDto,
  ) {
    return this.paymentExports.findPage(
      actorId(req),
      query,
      req.organizationScope,
      ...tenantArg(req),
    );
  }
  @Get('payments/check-duplicate')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Find an existing payment with the same reference' })
  @ApiQuery({ name: 'transactionId', required: true })
  @ApiQuery({ name: 'paymentMethod', required: false })
  checkDuplicate(
    @Req() req: RoleScopedRequest,
    @Query('transactionId') transactionId?: string,
    @Query('paymentMethod') paymentMethod?: string,
  ) {
    return this.extra.findDuplicate(
      actorId(req),
      transactionId ?? '',
      paymentMethod,
      req.organizationScope,
    );
  }
  @Post('payments/pending')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a pending payment for an online intent' })
  @LegacyFinanceWriterRoute()
  createPending(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreatePendingPaymentDto,
  ) {
    return this.extra.createPending(actorId(req), dto, req.organizationScope);
  }
  @Get('invoices/unreconciled')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Invoices with at least one unreconciled payment' })
  unreconciledInvoices(@Req() req: RoleScopedRequest) {
    return this.extra.findUnreconciledInvoices(
      actorId(req),
      req.organizationScope,
    );
  }
  @Get('invoices/:id/receipts')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Completed payments (receipts) for an invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceReceipts(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.extra.findReceiptsByInvoice(
      actorId(req),
      id,
      req.organizationScope,
    );
  }
  @Patch('payments/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @LegacyPaymentEditDocs()
  @ApiOkResponse({ type: FinanceAdjustmentsCorrectionResponseDto })
  @LegacyFinanceWriterRoute()
  updatePayment(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentDto,
  ) {
    return this.paymentEdits.dispose(actorTenant(req), id, dto);
  }
}
