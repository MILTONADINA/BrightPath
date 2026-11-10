import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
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
import { PendingPaymentReversalPageDto } from './dto/pending-payment-reversal-page.dto';
import { PendingPaymentReversalsQueryDto } from './dto/pending-payment-reversals-query.dto';
import { PaymentReversalService } from './payment-reversal.service';

/**
 * BP-PAYMENT-REVERSAL-001 approver queue (LB-06-F04). Lists the requests the
 * caller may decide in their school scope. Approver roles follow the decision
 * route; the LB-07 answer is still pending.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentReversalApprovalsController {
  constructor(private readonly reversals: PaymentReversalService) {}

  @Get('payment-reversals/pending')
  @ApiOperation({
    summary:
      'List pending payment reversal requests the caller may decide (paginated, max 100)',
  })
  @ApiOkResponse({ type: PendingPaymentReversalPageDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid limit (1 to 100) or offset (0 or more)',
  })
  @Roles(UserRole.BURSAR, UserRole.PRINCIPAL)
  async listPending(
    @Request() req: RoleScopedRequest,
    @Query() query: PendingPaymentReversalsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.reversals.listPending(
      tenantId,
      req.user.sub,
      { limit: query.limit ?? 25, offset: query.offset ?? 0 },
      req.organizationScope,
    );
  }
}
