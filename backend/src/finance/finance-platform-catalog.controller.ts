import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PlatformInvoicesQueryDto } from './dto/platform-invoices-query.dto';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';

/** Cross-tenant subscription catalog reads for platform analytics only. */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePlatformCatalogController {
  constructor(private readonly catalog: FinanceSubscriptionCatalogService) {}

  @Get('plan-instances')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Plan instances across all tenants' })
  planInstances(@Query() query: PlatformInvoicesQueryDto) {
    return this.catalog.listPlatformPlanInstances(query.page, query.limit);
  }
}
