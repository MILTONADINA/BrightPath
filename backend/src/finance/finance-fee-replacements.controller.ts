import { FeeMoneyWrite } from '../finance-collection/finance-collection-capability.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { Body, Controller, Get, Post, Query, Request } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';
import {
  FeeReplacementRefusalPageDto,
  FeeReplacementRefusalsQueryDto,
  FeeReplacementResponseDto,
  RecordFeeReplacementDto,
} from './dto/fee-replacement.dto';
import {
  FeePolicyControllerSecurity,
  FeePolicyDraftAuthority,
  FeePolicyRequest,
  feePolicyScope,
} from './fee-policy-controller.helper';
import { FeePolicyResponses } from './dto/fee-policy.dto';
import { recordFeeReplacement } from './fee-replacement-record.helper';
import { replacementRefusals } from './fee-replacement-refusals.helper';

/** FR-019.b and FR-019.d: the stored draft grant only; no role label. */
@ApiTags('Finance')
@Controller('finance/fee-replacements')
@FeePolicyControllerSecurity()
export class FinanceFeeReplacementsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @FeeMoneyWrite()
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @ApiOperation({ summary: 'Record which fee a fee replaces' })
  @ProjectResponseOnto(FeeReplacementResponseDto)
  @ApiCreatedResponse({ type: FeeReplacementResponseDto })
  @FeePolicyResponses([201, FeeReplacementResponseDto], 400, 404, 409)
  @FeePolicyDraftAuthority()
  record(
    @Request() req: FeePolicyRequest,
    @Body() dto: RecordFeeReplacementDto,
  ) {
    return recordFeeReplacement(
      this.prisma,
      {
        tenantId: requireTenantId(req.user.tenant_id),
        schools: feePolicyScope(req).organizationIds,
        actorId: requireActorId(req.user.sub),
      },
      dto,
    );
  }

  @Get('refusals')
  @ApiOperation({
    summary: 'Old and new fees of the learners a batch refused (max 100)',
  })
  @ProjectResponseOnto(FeeReplacementRefusalPageDto)
  @ApiOkResponse({ type: FeeReplacementRefusalPageDto })
  @FeePolicyResponses([200, FeeReplacementRefusalPageDto], 400, 404)
  @FeePolicyDraftAuthority()
  refusals(
    @Request() req: FeePolicyRequest,
    @Query() query: FeeReplacementRefusalsQueryDto,
  ) {
    return replacementRefusals(
      this.prisma,
      requireTenantId(req.user.tenant_id),
      feePolicyScope(req).organizationIds,
      query.batch_id,
      query.cursor,
    );
  }
}
