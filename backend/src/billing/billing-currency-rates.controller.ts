import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BillingCurrencyRatesService } from './billing-currency-rates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  CurrencyRateQueryDto,
  LatestCurrencyRatesQueryDto,
  UpsertCurrencyRateDto,
} from './dto/currency-rate.dto';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PLATFORM_REPORTING_CURRENCY } from '../platform/platform-revenue-currency.helper';

/**
 * Platform-level currency reference data. The READS are used across surfaces
 * for FX conversion, so any authenticated user may perform them; the WRITE is
 * PLATFORM_ADMIN only.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('currency-rates')
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingCurrencyRatesController {
  constructor(private readonly svc: BillingCurrencyRatesService) {}

  @Get()
  @SkipRoles()
  @ApiOperation({ summary: 'Most-recent FX rate for a currency pair' })
  getRate(@Query() query: CurrencyRateQueryDto) {
    return this.svc.getRate(query);
  }

  /**
   * The unit every stored rate must be QUOTED INTO for the platform to use it.
   *
   * This endpoint exists because restating the constant on the other side of
   * the wire got it wrong immediately: the admin screen quoted its rates into
   * USD while PlatformRevenueFxService looks up `X -> KES`, so every rate an
   * operator typed was stored in a pair nothing queries, and every non-KES
   * tenant stayed EXCLUDED from the platform revenue total with only a server
   * log to say so. There is one source of truth and it is served, not copied.
   */
  @Get('reporting-currency')
  @SkipRoles()
  @ApiOperation({
    summary: 'The currency platform reporting converts every tenant into',
  })
  reportingCurrency(): { currency: string } {
    return { currency: PLATFORM_REPORTING_CURRENCY };
  }

  @Get('latest')
  @SkipRoles()
  @ApiOperation({
    summary:
      'Latest stored rate for every base currency into one quote currency',
  })
  listLatest(@Query() query: LatestCurrencyRatesQueryDto) {
    return this.svc.listLatest(query);
  }

  /**
   * PLATFORM_ADMIN only: this is the table every tenant's revenue is converted
   * with (PlatformRevenueFxService), so a wrong row misstates platform-wide
   * money. It replaces the hand-typed `rate_to_usd` copy the Currency &
   * Localization screen used to persist into platform_settings.
   */
  @Put()
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Record a platform FX reference rate' })
  upsert(@Body() dto: UpsertCurrencyRateDto) {
    return this.svc.upsert(dto);
  }
}
