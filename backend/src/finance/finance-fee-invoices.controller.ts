import {
  Controller,
  Post,
  Body,
  Headers,
  Param,
  ParseUUIDPipe,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  FeePolicyRequest,
  requireFeePolicyIdempotencyKey,
} from './fee-policy-controller.helper';
import {
  IssueFeePolicyInvoicesDto,
  ManualInvoiceSettlementDto,
} from './dto/fee-policy-invoice.dto';
import { FeePolicyInvoiceIssueService } from './fee-policy-invoice-issue.service';
import { InvoiceManualSettlementService } from './invoice-manual-settlement.service';

const INVOICE_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
] as const;

const IDEMPOTENCY_HEADER = ApiHeader({
  name: 'idempotency-key',
  required: true,
  description:
    'Client-generated key, 8-128 characters of letters, digits, "_" or "-". A retry with the same key replays the first result without a second write.',
});

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceFeeInvoicesController {
  constructor(
    private readonly issuer: FeePolicyInvoiceIssueService,
    private readonly settlements: InvoiceManualSettlementService,
  ) {}

  @Post('fee-policy-versions/:id/invoices')
  @ApiOperation({
    summary:
      'Issue invoices (one student or a class section) from a published fee policy version',
  })
  @IDEMPOTENCY_HEADER
  @ApiNotFoundResponse({ description: 'Version or student not found in scope' })
  @ApiConflictResponse({
    description: 'Version is not published, or a target is not eligible',
  })
  @Roles(...INVOICE_ROLES)
  issueFromFeePolicy(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: IssueFeePolicyInvoicesDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    requireFeePolicyIdempotencyKey(operationKey);
    return this.issuer.issue(
      requireActorId(req.user.sub),
      id,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post('invoices/:id/manual-settlements')
  @ApiOperation({
    summary:
      'Record a manual (cash or bank) settlement against an open invoice',
  })
  @IDEMPOTENCY_HEADER
  @ApiNotFoundResponse({ description: 'Invoice not found in scope' })
  @ApiConflictResponse({
    description: 'Invoice not open, amount exceeds balance, or key reused',
  })
  @Roles(...INVOICE_ROLES)
  settleInvoice(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ManualInvoiceSettlementDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    const key = requireFeePolicyIdempotencyKey(operationKey);
    return this.settlements.settle(
      requireActorId(req.user.sub),
      id,
      data,
      key,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
