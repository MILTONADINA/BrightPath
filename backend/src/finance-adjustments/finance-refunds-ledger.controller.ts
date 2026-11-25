import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from '../finance-collection/applicability/finance-collection-applicability.guard';
import { FinanceCollectionOperationContractGuard } from '../finance-collection/contracts/finance-collection-operation-contract.guard';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionApproval,
  RequiresFinanceCollectionCapability,
} from '../finance-collection/finance-collection-capability.guard';
import {
  FinanceLedgerRefundDecisionDto,
  FinanceLedgerRefundListQueryDto,
  FinanceLedgerRefundPageDto,
  FinanceLedgerRefundRequestDto,
  FinanceLedgerRefundResponseDto,
} from './dto/finance-refunds-ledger.dto';
import { FinanceRefundsLedgerService } from './finance-refunds-ledger.service';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-029 / BP-PAYMENT-REFUND-001 at the paths the requirement names:
 * `POST /finance/refunds` requests, `POST /finance/refunds/:id/decision`
 * applies or rejects, `GET /finance/refunds` lists. The route stack is the
 * ledger one every exact-money mutation in this family uses, so the refund
 * cannot bypass a gate its sibling transitions pass:
 * - the operation-contract guard refuses a route whose contract is not
 *   IMPLEMENTED (fail closed until the catalogue change lands);
 * - the applicability guard refuses a requirement row the signed release
 *   admission set does not admit, before any domain read;
 * - the capability guard admits `finance.refund.request` for the request, the
 *   APPROVE duty of `finance.refund.approve` for the decision (recording
 *   authority alone can never decide) and `finance.adjustment.read` for the
 *   list, resolving the caller's schools from the role-grant store.
 * `DELETE /finance/refunds/:id` is deliberately absent: a refund is rejected,
 * never deleted (append-only fact).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@ApiNotFoundResponse({
  description:
    'RELEASE.OPERATION.DISABLED, or uniform not-found for out-of-scope ids',
})
@Controller('finance/refunds')
@FinanceCollectionRequirement('BP-PAYMENT-REFUND-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceRefundsLedgerController {
  constructor(private readonly refunds: FinanceRefundsLedgerService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability('finance.refund.request')
  @ApiOperation({
    summary: 'Request one exact refund of one conclusively settled source',
  })
  @ApiCreatedResponse({ type: FinanceLedgerRefundResponseDto })
  @ApiConflictResponse({
    description:
      'Headroom (refunds and reversals), settlement not conclusive, unwind plan or intent conflict',
  })
  @ApiForbiddenResponse({
    description:
      'finance.refund.request missing, or a provider-settled capture that only the provider refund operation may refund',
  })
  request(
    @Body() dto: FinanceLedgerRefundRequestDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.refunds.request(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/decision')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionApproval('finance.refund.approve')
  @ApiOperation({
    summary:
      'Apply (unwinding planned allocations) or reject one requested refund',
  })
  @ApiOkResponse({ type: FinanceLedgerRefundResponseDto })
  @ApiForbiddenResponse({
    description: 'Requester cannot decide their own refund',
  })
  @ApiConflictResponse({
    description: 'Already decided, headroom, unwind plan or intent conflict',
  })
  decide(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FinanceLedgerRefundDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.refunds.decide(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get()
  @RequiresFinanceCollectionCapability('finance.adjustment.read')
  @ApiOperation({ summary: 'List refund facts in scope (cursor, max 100)' })
  @ApiOkResponse({ type: FinanceLedgerRefundPageDto })
  list(
    @Query() query: FinanceLedgerRefundListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.refunds.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}
