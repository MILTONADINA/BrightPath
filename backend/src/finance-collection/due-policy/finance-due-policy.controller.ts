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
import { FinanceDuePolicyService } from './finance-due-policy.service';
import {
  FinanceDueEvaluationResponseDto,
  FinanceDuePolicyCurrentQueryDto,
  FinanceDuePolicyCurrentResponseDto,
  FinanceDuePolicyRecordDto,
  FinanceDuePolicyResponseDto,
} from './finance-due-policy.dto';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/**
 * FR-017 due-policy control. Recording needs `finance.due_policy.manage`;
 * evaluation needs `finance.adjustment.read`. No grant source exists while
 * OWNER-GRANT-001 is open and the row is unlisted in FIRST_SCHOOL_PORTAL_V1,
 * so every route is denied by default (FR-005).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/due-policies')
@FinanceCollectionRequirement('BP-FINANCE-DUE-POLICY-001')
@UseGuards(
  FinanceCollectionOperationContractGuard,
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class FinanceDuePolicyController {
  constructor(private readonly policies: FinanceDuePolicyService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability('finance.due_policy.manage')
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({ summary: 'Record or supersede the school due policy' })
  @ApiResponse({ status: 201, type: FinanceDuePolicyResponseDto })
  @ApiResponse({ status: 404, description: 'School not in scope' })
  @ApiResponse({ status: 409, description: 'Stale version or intent conflict' })
  record(
    @Body() dto: FinanceDuePolicyRecordDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policies.record(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get('current')
  @RequiresFinanceCollectionCapability('finance.due_policy.manage')
  @ApiOperation({ summary: 'The current due policy of one school, or null' })
  @ApiResponse({ status: 200, type: FinanceDuePolicyCurrentResponseDto })
  @ApiResponse({ status: 404, description: 'School not in scope' })
  current(
    @Query() query: FinanceDuePolicyCurrentQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policies.current(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query.organization_id,
    );
  }

  @Get('evaluations/:invoiceId')
  @RequiresFinanceCollectionCapability('finance.adjustment.read')
  @ApiOperation({
    summary: 'What the due policy permits for one obligation now (read-only)',
  })
  @ApiResponse({ status: 200, type: FinanceDueEvaluationResponseDto })
  @ApiResponse({ status: 404, description: 'Obligation not found in scope' })
  evaluate(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policies.evaluate(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      invoiceId,
    );
  }
}
