import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BillingCurrencyRatesService } from './billing-currency-rates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrencyRateQueryDto } from './dto/currency-rate.dto';

/**
 * Platform-level currency reference data. Read-only and used across surfaces
 * for FX conversion, so any authenticated user may read it (no specific role).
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
}
