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
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { BillingPeriodChoicesService } from './billing-period-choices.service';
import { assertBillingReader } from './billing-reader.helper';
import {
  PlatformBillingChoicePageDto,
  PlatformBillingChoicesQueryDto,
} from './dto/billing-period-choices.dto';

/** BPR-6: the billing screen's two lists, admitted exactly as the read. */
@ApiTags('Platform Billing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform billing authority required' })
@Controller('platform/billing-period-choices')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipRoles()
export class PlatformBillingChoicesController {
  constructor(
    private readonly choices: BillingPeriodChoicesService,
    private readonly sources: AuthoritySourceResolver,
  ) {}

  @Get('tenants')
  @ApiOperation({ summary: 'Tenants by name (keyset, at most 100)' })
  @ProjectedResponse(PlatformBillingChoicePageDto)
  async tenants(
    @Query() query: PlatformBillingChoicesQueryDto,
    @Req() req: Request,
  ): Promise<PlatformBillingChoicePageDto> {
    await assertBillingReader(this.sources, requestGrantPrincipalId(req));
    return this.choices.tenants(query.limit, query.cursor);
  }

  @Get('tenants/:tenantId/schools')
  @ApiOperation({ summary: "A tenant's schools by name (at most 100)" })
  @ProjectedResponse(PlatformBillingChoicePageDto)
  async schools(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: PlatformBillingChoicesQueryDto,
    @Req() req: Request,
  ): Promise<PlatformBillingChoicePageDto> {
    await assertBillingReader(this.sources, requestGrantPrincipalId(req));
    return this.choices.schools(tenantId, query.limit, query.cursor);
  }
}
