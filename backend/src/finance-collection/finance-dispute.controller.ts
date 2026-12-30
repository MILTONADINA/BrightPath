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
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from './applicability/finance-collection-applicability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionCapability,
} from './finance-collection-capability.guard';
import { FINANCE_COLLECTION_CAPABILITY } from './finance-collection-capability.service';
import { FinanceDisputeService } from './finance-dispute.service';
import {
  FinanceDisputeListQueryDto,
  FinanceDisputeOpenDto,
  FinanceDisputeResolveDto,
  FinanceDisputeResponseDto,
} from './dto/finance-dispute.dto';
import { FinanceDisputePageDto } from './dto/finance-collection-page-response.dto';
import { FinanceCollectionOperationContractGuard } from './contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-024 payment disputes (list C, disabled in every current profile). Every
 * route needs an explicit finance capability and none is granted, so no
 * success path is reachable until a profile and grant source exist (FR-005).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/disputes')
@FinanceCollectionRequirement('BP-PAYMENT-DISPUTE-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceDisputeController {
  constructor(private readonly disputes: FinanceDisputeService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(
    FINANCE_COLLECTION_CAPABILITY.DISPUTE_MANAGE,
  )
  @ApiOperation({ summary: 'Open one dispute against one settled payment' })
  @ApiResponse({ status: 201, type: FinanceDisputeResponseDto })
  @ApiResponse({ status: 404, description: 'Settlement not found in scope' })
  @ApiResponse({ status: 409, description: 'Headroom or intent conflict' })
  @ApiResponse({
    status: 422,
    description: 'Unsettled payment or currency mismatch',
  })
  open(@Body() dto: FinanceDisputeOpenDto, @Req() req: RoleScopedRequest) {
    return this.disputes.open(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/resolution')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(
    FINANCE_COLLECTION_CAPABILITY.DISPUTE_RESOLVE,
  )
  @ApiOperation({
    summary: 'Resolve an open dispute (resolver is not the opener)',
  })
  @ApiResponse({ status: 200, type: FinanceDisputeResponseDto })
  @ApiResponse({ status: 404, description: 'Dispute not found in scope' })
  @ApiResponse({ status: 409, description: 'Stale version or intent conflict' })
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FinanceDisputeResolveDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.disputes.resolve(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get()
  @RequiresFinanceCollectionCapability(
    FINANCE_COLLECTION_CAPABILITY.ADJUSTMENT_READ,
  )
  @ApiOperation({ summary: 'List disputes in scope (cursor, max 100)' })
  @ApiResponse({
    status: 200,
    type: FinanceDisputePageDto,
    description: 'Page with next_cursor and complete',
  })
  list(
    @Query() query: FinanceDisputeListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.disputes.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}
