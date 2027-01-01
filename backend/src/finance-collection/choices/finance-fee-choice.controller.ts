import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from '../applicability/finance-collection-applicability.guard';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionCapability,
} from '../finance-collection-capability.guard';
import {
  FinanceFeeChoicePageDto,
  FinanceFeeChoicePageQueryDto,
  FinanceFeeChoiceSchoolQueryDto,
  FinanceFeeChoiceYearQueryDto,
} from './finance-fee-choice.dto';
import { FinanceFeeChoiceService } from './finance-fee-choice.service';

const NO_SCOPE = { tenantWide: false, organizationIds: [] as string[] };

/** INV-AUTHZ-614: pick lists for fee drafts and fee items (reads only). */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Finance capability missing' })
@Controller('finance/fee-choices')
@FinanceCollectionRequirement('BP-FEE-ITEM-001')
@UseGuards(
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
@RequiresFinanceCollectionCapability('finance.fee.draft')
export class FinanceFeeChoiceController {
  constructor(private readonly choices: FinanceFeeChoiceService) {}

  @Get('schools')
  @ApiOperation({ summary: 'Schools of the caller fee-drafting grant' })
  @ApiOkResponse({ type: FinanceFeeChoicePageDto })
  schools(
    @Query() query: FinanceFeeChoicePageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.schools(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }

  @Get('academic-years')
  @ApiOperation({ summary: 'Academic years to pick on a fee form' })
  @ApiOkResponse({ type: FinanceFeeChoicePageDto })
  academicYears(
    @Query() query: FinanceFeeChoiceSchoolQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.academicYears(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }

  @Get('terms')
  @ApiOperation({ summary: 'Terms of one year to pick on a fee form' })
  @ApiOkResponse({ type: FinanceFeeChoicePageDto })
  terms(
    @Query() query: FinanceFeeChoiceYearQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.terms(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }

  @Get('grade-levels')
  @ApiOperation({ summary: 'Grade levels to pick on a fee form' })
  @ApiOkResponse({ type: FinanceFeeChoicePageDto })
  gradeLevels(
    @Query() query: FinanceFeeChoiceSchoolQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.gradeLevels(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'Fee structures to pick on a fee draft' })
  @ApiOkResponse({ type: FinanceFeeChoicePageDto })
  feeStructures(
    @Query() query: FinanceFeeChoiceYearQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.feeStructures(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_SCOPE,
      query,
    );
  }
}
