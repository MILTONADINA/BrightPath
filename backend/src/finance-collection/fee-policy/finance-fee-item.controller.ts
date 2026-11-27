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
  ApiForbiddenResponse,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from '../applicability/finance-collection-applicability.guard';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionCapability,
} from '../finance-collection-capability.guard';
import { FinanceFeeItemService } from './finance-fee-item.service';
import {
  FinanceFeeItemCreateDto,
  FinanceFeeItemListQueryDto,
  FinanceFeeItemPageDto,
  FinanceFeeItemResponseDto,
  FinanceFeeItemSupersedeDto,
} from './finance-fee-item.dto';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-014 fee items. Every route needs `finance.fee.draft` in the item's
 * school; no grant source exists while OWNER-GRANT-001 is open, so no success
 * path is reachable (FR-005). The global IdempotencyInterceptor binds the
 * Idempotency-Key header; the body `intent_id` is the domain ZERO_OR_ONE key.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/fee-items')
@FinanceCollectionRequirement('BP-FEE-ITEM-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceFeeItemController {
  constructor(private readonly items: FinanceFeeItemService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability('finance.fee.draft')
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({ summary: 'Create one exactly scoped fee item (version 1)' })
  @ApiResponse({ status: 201, type: FinanceFeeItemResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid amount or due rule' })
  @ApiResponse({ status: 404, description: 'School not in scope' })
  @ApiResponse({ status: 409, description: 'Overlap or intent conflict' })
  @ApiResponse({ status: 422, description: 'Period or cohort not in school' })
  create(@Body() dto: FinanceFeeItemCreateDto, @Req() req: RoleScopedRequest) {
    return this.items.create(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/supersede')
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability('finance.fee.draft')
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({
    summary: 'Supersede the current version with a new one (compare-and-set)',
  })
  @ApiResponse({ status: 201, type: FinanceFeeItemResponseDto })
  @ApiResponse({ status: 404, description: 'Fee item not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Stale version, overlap, in use or intent conflict',
  })
  @ApiResponse({
    status: 422,
    description: 'School, cohort or currency differs from the current version',
  })
  supersede(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FinanceFeeItemSupersedeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.items.supersede(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get()
  @RequiresFinanceCollectionCapability('finance.fee.draft')
  @ApiOperation({ summary: 'List fee items in scope (cursor, max 100)' })
  @ApiResponse({ status: 200, type: FinanceFeeItemPageDto })
  list(
    @Query() query: FinanceFeeItemListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.items.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}
