import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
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
import { ProjectedResponse } from '../common/validation/response-projection';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { BillingPeriodReadService } from './billing-period-read.service';
import {
  PlatformBillingPeriodPageDto,
  PlatformBillingPeriodsQueryDto,
} from './dto/billing-period-read.dto';

/**
 * BPR-1: the live platform-operator grant is the whole authority. No RolesGuard:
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
  constructor(private readonly periods: BillingPeriodReadService) {}

  @Get()
  @ApiOperation({
    summary: "List one school's stored billing periods (keyset, at most 100)",
  })
  @ProjectedResponse(PlatformBillingPeriodPageDto)
  @ApiNotFoundResponse({ description: 'No such school in that tenant' })
  list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: PlatformBillingPeriodsQueryDto,
  ): Promise<PlatformBillingPeriodPageDto> {
    return this.periods.list(tenantId, schoolId, query.limit, query.after);
  }
}
