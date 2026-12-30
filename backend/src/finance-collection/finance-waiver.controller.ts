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
import { FinanceWaiverService } from './finance-waiver.service';
import {
  FinanceWaiverDecisionDto,
  FinanceWaiverListQueryDto,
  FinanceWaiverRequestDto,
  FinanceWaiverResponseDto,
} from './dto/finance-waiver.dto';
import { FinanceWaiverPageDto } from './dto/finance-collection-page-response.dto';
import { FinanceCollectionOperationContractGuard } from './contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-020 waivers. Every route needs an explicit finance capability; none is
 * granted while OWNER-GRANT-001 is open and OWNER-FINANCE-001 keeps waivers
 * disabled, so no success path is reachable (FR-005).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/waivers')
@FinanceCollectionRequirement('BP-INVOICE-WAIVER-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceWaiverController {
  constructor(private readonly waivers: FinanceWaiverService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(
    FINANCE_COLLECTION_CAPABILITY.WAIVER_APPLY,
  )
  @ApiOperation({ summary: 'Request one exact waiver against one obligation' })
  @ApiResponse({ status: 201, type: FinanceWaiverResponseDto })
  @ApiResponse({ status: 404, description: 'Obligation not found in scope' })
  @ApiResponse({ status: 409, description: 'Headroom or intent conflict' })
  @ApiResponse({
    status: 422,
    description: 'Currency mismatch or closed obligation',
  })
  request(@Body() dto: FinanceWaiverRequestDto, @Req() req: RoleScopedRequest) {
    return this.waivers.request(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/decision')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability(
    FINANCE_COLLECTION_CAPABILITY.WAIVER_APPROVE,
  )
  @ApiOperation({
    summary: 'Apply or reject a requested waiver (not the requester)',
  })
  @ApiResponse({ status: 200, type: FinanceWaiverResponseDto })
  @ApiResponse({ status: 404, description: 'Waiver not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Already decided, headroom or intent conflict',
  })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FinanceWaiverDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.waivers.decide(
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
  @ApiOperation({ summary: 'List waivers in scope (cursor, max 100)' })
  @ApiResponse({
    status: 200,
    type: FinanceWaiverPageDto,
    description: 'Page with next_cursor and complete',
  })
  list(
    @Query() query: FinanceWaiverListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.waivers.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}
