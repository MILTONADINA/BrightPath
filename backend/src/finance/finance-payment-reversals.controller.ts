import {
  Body,
  Controller,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { ApprovePaymentReversalDto } from './dto/approve-payment-reversal.dto';
import { PaymentReversalResponseDto } from './dto/payment-reversal-response.dto';
import { RejectPaymentReversalDto } from './dto/reject-payment-reversal.dto';
import { RequestPaymentReversalDto } from './dto/request-payment-reversal.dto';
import { requirePaymentReversalIdempotencyKey } from './payment-reversal-core.helper';
import { PaymentReversalService } from './payment-reversal.service';

/**
 * BP-PAYMENT-REVERSAL-001 (LB-06-F04). A finance preparer requests the reversal;
 * a different finance approver decides it. The approver's role set is a policy
 * value pending the school's written LB-07 answer, not a hard-coded ban.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentReversalsController {
  constructor(private readonly reversals: PaymentReversalService) {}

  @Post('payments/:id/reversals')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary:
      'Request a reversal of one manual payment (append-only, idempotent)',
  })
  @ApiHeader({
    name: 'idempotency-key',
    required: true,
    description:
      'reversal:<paymentId>:<token>; a replay returns the same request',
  })
  @ApiCreatedResponse({ type: PaymentReversalResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'Invalid key, invalid reason (blank or over 500 characters), or payment is not manual',
  })
  @ApiResponse({ status: 404, description: 'Payment not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Live reversal, refund or allocation conflict',
  })
  @Roles(UserRole.FINANCE, UserRole.BURSAR)
  async requestReversal(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') operationKey: string | undefined,
    @Body() dto: RequestPaymentReversalDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const key = requirePaymentReversalIdempotencyKey(id, operationKey);
    return this.reversals.request(
      tenantId,
      id,
      req.user.sub,
      key,
      dto.reason.trim(),
      req.organizationScope,
    );
  }

  @Post('payment-reversals/:id/approve')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary: 'Approve a requested payment reversal and apply it to the invoice',
  })
  @ApiCreatedResponse({ type: PaymentReversalResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid request body (note longer than 500 characters)',
  })
  @ApiResponse({ status: 403, description: 'Approver is the preparer' })
  @ApiResponse({ status: 404, description: 'Reversal not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Reversal is not requested, or state changed',
  })
  @Roles(UserRole.BURSAR, UserRole.PRINCIPAL)
  async approveReversal(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApprovePaymentReversalDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.reversals.approve(
      tenantId,
      id,
      req.user.sub,
      dto.note ?? null,
      req.organizationScope,
    );
  }

  @Post('payment-reversals/:id/reject')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Reject a requested payment reversal' })
  @ApiCreatedResponse({ type: PaymentReversalResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid request body (blank or over 500 characters)',
  })
  @ApiResponse({ status: 403, description: 'Decider is the preparer' })
  @ApiResponse({ status: 404, description: 'Reversal not found in scope' })
  @ApiResponse({ status: 409, description: 'Reversal is not requested' })
  @Roles(UserRole.BURSAR, UserRole.PRINCIPAL)
  async rejectReversal(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectPaymentReversalDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.reversals.reject(
      tenantId,
      id,
      req.user.sub,
      dto.note.trim(),
      req.organizationScope,
    );
  }
}
