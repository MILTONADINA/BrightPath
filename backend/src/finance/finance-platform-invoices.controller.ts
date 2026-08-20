import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FinancePlatformInvoicesService } from './finance-platform-invoices.service';
import { PlatformInvoicesQueryDto } from './dto/platform-invoices-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * The PLATFORM billing console's invoice read. Separate controller (and
 * separate route prefix) from FinanceSubscriptionsController on purpose: every
 * route there is scoped to the caller's own tenant, and the platform console
 * needs BrightPath's receivables across ALL tenants. PLATFORM_ADMIN only.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePlatformInvoicesController {
  constructor(private readonly invoices: FinancePlatformInvoicesService) {}

  @Get('subscription-invoices')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary:
      'Subscription invoices across ALL tenants, with row count and cross-tenant totals (platform admin)',
  })
  listAll(@Query() query: PlatformInvoicesQueryDto) {
    return this.invoices.listAllTenantInvoices(
      query.page ?? 1,
      query.limit ?? 100,
    );
  }
}
