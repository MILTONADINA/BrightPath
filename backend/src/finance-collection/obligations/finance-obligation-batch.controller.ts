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
import { FinanceObligationBatchService } from './finance-obligation-batch.service';
import {
  FinanceObligationBatchCreateDto,
  FinanceObligationBatchResponseDto,
  FinanceObligationBatchResumeDto,
  FinanceObligationItemListQueryDto,
  FinanceObligationItemPageDto,
} from './finance-obligation-batch.dto';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-019 obligation batches. Every route needs `finance.invoice.issue` in the
 * version's school; no grant source exists while OWNER-GRANT-001 is open, so
 * no success path is reachable (FR-005). Rate: 5 batch creations per
 * principal per 10 minutes (provisional, LB-34).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/obligation-batches')
@FinanceCollectionRequirement('BP-INVOICE-ISSUE-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
@RequiresFinanceCollectionCapability('finance.invoice.issue')
export class FinanceObligationBatchController {
  constructor(private readonly batches: FinanceObligationBatchService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ long: { ttl: 600000, limit: 5 } })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({
    summary: 'Capture a frozen cohort from a published version and issue it',
  })
  @ApiResponse({ status: 201, type: FinanceObligationBatchResponseDto })
  @ApiResponse({ status: 404, description: 'Version not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Intent reused for another request',
  })
  @ApiResponse({
    status: 422,
    description: 'Unpublished version, unusable due rule or wrong term',
  })
  create(
    @Body() dto: FinanceObligationBatchCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.batches.create(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/resume')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({ summary: 'Decide the next chunk of unfinished items' })
  @ApiResponse({ status: 200, type: FinanceObligationBatchResponseDto })
  @ApiResponse({ status: 404, description: 'Batch not found in scope' })
  resume(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: FinanceObligationBatchResumeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.batches.resume(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read one batch with its per-outcome counts' })
  @ApiResponse({ status: 200, type: FinanceObligationBatchResponseDto })
  @ApiResponse({ status: 404, description: 'Batch not found in scope' })
  read(@Param('id', ParseUUIDPipe) id: string, @Req() req: RoleScopedRequest) {
    return this.batches.read(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      id,
    );
  }

  @Get(':id/items')
  @ApiOperation({
    summary:
      'List batch items (cursor, max 100); outcome=pending is unfinished',
  })
  @ApiResponse({ status: 200, type: FinanceObligationItemPageDto })
  @ApiResponse({ status: 404, description: 'Batch not found in scope' })
  items(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: FinanceObligationItemListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.batches.items(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}
