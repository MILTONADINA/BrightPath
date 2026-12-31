import { ProjectResponseOnto } from '../common/validation/response-projection';
import { Controller, Get, Query, Request } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { requireTenantId } from '../common/require-tenant-id';
import { requestGrantPrincipalId } from '../common/request-identity';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import {
  FeePolicyChoicesQueryDto,
  FeePolicyChoicesResponseDto,
} from './dto/fee-policy-choices.dto';
import {
  FEE_POLICY_DRAFT_CAPABILITY,
  FeePolicyControllerSecurity,
  FeePolicyDraftReadAuthority,
  FeePolicyRequest,
  feePolicyScope,
} from './fee-policy-controller.helper';
import { PrismaService } from '../prisma/prisma.service';
import { feePolicyChoices } from './fee-policy-choices.helper';

/** FR-015: the one read behind the fee screens, under the draft read authority. */
@ApiTags('Finance')
@Controller('finance')
@FeePolicyControllerSecurity()
export class FinanceFeePolicyChoicesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: FinanceCollectionCapabilityService,
  ) {}

  @Get('fee-policy-choices')
  @ApiOperation({
    summary: "Choices of the fee screens for the caller's school",
  })
  @ProjectResponseOnto(FeePolicyChoicesResponseDto)
  @ApiOkResponse({ type: FeePolicyChoicesResponseDto })
  @FeePolicyDraftReadAuthority()
  async choices(
    @Request() req: FeePolicyRequest,
    @Query() query: FeePolicyChoicesQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const drafting = await this.capability.organizationsWith(
      tenantId,
      requestGrantPrincipalId(req as never),
      FEE_POLICY_DRAFT_CAPABILITY,
    );
    return feePolicyChoices(
      this.prisma,
      tenantId,
      feePolicyScope(req),
      query,
      drafting.length > 0,
    );
  }
}
