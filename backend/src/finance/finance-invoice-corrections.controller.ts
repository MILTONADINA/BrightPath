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
  DecideInvoiceCorrectionDto,
  RequestInvoiceCorrectionDto,
} from './dto/invoice-correction.dto';
import { InvoiceCorrectionService } from './invoice-correction.service';

/** Same finance roles as the fee-invoice routes. School scope is applied in the service. */
const CORRECTION_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
] as const;

const IDEMPOTENCY_HEADER = ApiHeader({
  name: 'idempotency-key',
  required: true,
  description:
    'Client-generated key, 8-128 characters of letters, digits, "_" or "-". A retry with the same key and body replays the first request.',
});

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceInvoiceCorrectionsController {
  constructor(private readonly corrections: InvoiceCorrectionService) {}

  @Post('invoices/:id/corrections')
  @ApiOperation({
    summary:
      'Request a reasoned correction that reduces an invoice balance (a different finance approver applies it)',
  })
  @IDEMPOTENCY_HEADER
  @ApiNotFoundResponse({ description: 'Invoice not found in scope' })
  @ApiConflictResponse({
    description:
      'Invoice not open, stale base, currency mismatch, amount above balance, or key reused',
  })
  @Roles(...CORRECTION_ROLES)
  requestCorrection(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RequestInvoiceCorrectionDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    const key = requireFeePolicyIdempotencyKey(operationKey);
    return this.corrections.request(
      requireActorId(req.user.sub),
      id,
      data,
      key,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post('invoice-corrections/:id/approve')
  @ApiOperation({
    summary:
      'Approve a requested invoice correction (approver must differ from the preparer and hold a school approver role)',
  })
  @ApiNotFoundResponse({ description: 'Correction not found in scope' })
  @ApiConflictResponse({
    description:
      'Correction not requested, or the invoice balance changed since the request',
  })
  @Roles(...CORRECTION_ROLES)
  approveCorrection(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: DecideInvoiceCorrectionDto,
  ) {
    return this.corrections.approve(
      requireActorId(req.user.sub),
      id,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
