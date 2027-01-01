import { Controller, Get, Inject, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AlumniOecAudit } from '../alumni/alumni-onboarding-events-contribution.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from '../alumni/alumni-oec-release.guard';
import {
  RequiresFundGrant,
  resolveFundActor,
  RestrictedFundStepUpGuard,
} from './restricted-fund-access.helper';
import { RestrictedFundListQueryDto } from './dto/restricted-fund.dto';
import { RestrictedFundSettlementPageView } from './dto/restricted-fund-settlement.dto';
import { listAllocatableSettlements } from './restricted-fund-settlement-list.helper';

/** Feature 48 SL-1: the guard chain, flag and grant of the allocation itself. */
@ApiTags('Finance restricted funds')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/fund-allocations/settlements')
@UseGuards(SupabaseGuard, AlumniOecReleaseGuard, RestrictedFundStepUpGuard)
@AlumniOecFlagGate('alumni.fundalloc.enabled')
export class RestrictedFundSettlementsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AlumniOecAudit,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
  ) {}

  @Get()
  @RequiresFundGrant('finance.fund.allocate')
  @Throttle({ medium: { limit: 30, ttl: 10_000 } })
  @ApiOperation({
    summary: 'Settlements with an unallocated amount (keyset, <=100)',
  })
  @ProjectedResponse(RestrictedFundSettlementPageView)
  async list(
    @Query() query: RestrictedFundListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await resolveFundActor(
      req,
      query.organization_id,
      this.grants,
    );
    return listAllocatableSettlements(
      { prisma: this.prisma, audit: this.audit },
      actor,
      query,
    );
  }
}
