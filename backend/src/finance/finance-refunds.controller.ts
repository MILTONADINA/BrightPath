import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Headers,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { RefundsService } from './refunds.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RefundsQueryDto } from './dto/finance-list-query.dto';
import { RefundPageResponseDto } from './dto/finance-paged-response.dto';
import {
  LegacyFullRefundRequestDto,
  LegacyRefundRequestDto,
} from './dto/legacy-refund-request.dto';
import { FinanceLedgerRefundResponseDto } from '../finance-adjustments/dto/finance-refunds-ledger.dto';
import { LegacyRefundDelegationService } from './legacy-refund-delegation.service';
import { requireRefundIdempotencyKey } from './refund-idempotency.helper';
import { settlementCallerArg } from './finance-route-args.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';

const REFUND_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
] as const;

// Both writers still answer 400 for an invalid body or a missing/unbound
// refund idempotency key, so the released 400 stays documented (INV-CONTRACT-032).
const INVALID_REFUND_REQUEST = 'Invalid refund body or idempotency key';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceRefundsController {
  constructor(
    private readonly refundsService: RefundsService,
    private readonly ledgerRefunds: LegacyRefundDelegationService,
  ) {}

  // FR-029: the amount is the ledger's remaining headroom, never a client value.
  @Post('refunds/full')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({
    summary: 'Request a full ledger refund using remaining headroom',
  })
  @ApiHeader({
    name: 'idempotency-key',
    required: true,
    description: 'Stable key in the form refund:<payment UUID>:<operation id>',
  })
  @ApiCreatedResponse({ type: FinanceLedgerRefundResponseDto })
  @ApiResponse({ status: 400, description: INVALID_REFUND_REQUEST })
  @Roles(...REFUND_ROLES)
  @LegacyFinanceWriterRoute()
  async createFullRefund(
    @Request() req: RoleScopedRequest,
    @Body() dto: LegacyFullRefundRequestDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    const caller = settlementCallerArg(req);
    const key = requireRefundIdempotencyKey(dto.payment_id, operationKey);
    return this.ledgerRefunds.requestFull(caller, dto, key);
  }

  // FR-029: one measured ledger refund request of one settlement.
  @Post('refunds')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: 'Request a ledger refund for a payment' })
  @ApiHeader({
    name: 'idempotency-key',
    required: true,
    description: 'Stable key in the form refund:<payment UUID>:<operation id>',
  })
  @ApiCreatedResponse({ type: FinanceLedgerRefundResponseDto })
  @ApiResponse({ status: 400, description: INVALID_REFUND_REQUEST })
  @Roles(...REFUND_ROLES)
  @LegacyFinanceWriterRoute()
  async createRefund(
    @Request() req: RoleScopedRequest,
    @Body() dto: LegacyRefundRequestDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    const caller = settlementCallerArg(req);
    const key = requireRefundIdempotencyKey(dto.payment_id, operationKey);
    return this.ledgerRefunds.requestAmount(caller, dto, key);
  }

  @Get('refunds')
  @ApiOperation({ summary: 'List refunds' })
  @ApiOkResponse({ type: RefundPageResponseDto })
  @Roles(...REFUND_ROLES)
  async findAllRefunds(
    @Request() req: RoleScopedRequest,
    @Query() query: RefundsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const limit = query.limit ?? 25;
    return this.refundsService.findAll(
      tenantId,
      {
        status: query.status,
        take: limit,
        after: query.after,
      },
      req.organizationScope,
    );
  }

  @Get('refunds/:id')
  @ApiOperation({ summary: 'Get a refund by ID' })
  @ApiResponse({ status: 200, description: 'Refund details' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(...REFUND_ROLES)
  async findOneRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.refundsService.findOne(id, tenantId, req.organizationScope);
  }
}
