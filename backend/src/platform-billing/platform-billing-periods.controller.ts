import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { BillingPeriodReadService } from './billing-period-read.service';
import { assertBillingReader } from './billing-reader.helper';
import {
  PlatformBillingPeriodPageDto,
  PlatformBillingPeriodsQueryDto,
} from './dto/billing-period-read.dto';

/**
 * BPR-1: the signed roster duty and the live platform-operator grant are the
 * authority. No RolesGuard:
 * it reads `user_roles` labels, and no product path writes one for an operator.
 */
@ApiTags('Platform Billing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@Controller('platform/tenants/:tenantId/schools/:schoolId/billing-periods')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipRoles()
export class PlatformBillingPeriodsController {
  constructor(
    private readonly periods: BillingPeriodReadService,
    private readonly sources: AuthoritySourceResolver,
  ) {}

  @Get()
  @ApiOperation({
    summary: "List one school's stored billing periods (keyset, at most 100)",
  })
  @ProjectedResponse(PlatformBillingPeriodPageDto)
  @ApiNotFoundResponse({ description: 'No such school in that tenant' })
  async list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: PlatformBillingPeriodsQueryDto,
    @Req() req: Request,
  ): Promise<PlatformBillingPeriodPageDto> {
    await assertBillingReader(this.sources, requestGrantPrincipalId(req));
    return this.periods.list(tenantId, schoolId, query.limit, query.after);
  }
}
