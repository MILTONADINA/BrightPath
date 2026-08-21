import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceAnalyticsService } from './finance-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN];

/** Finance dashboard analytics endpoints (all static /finance/analytics/* paths). */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceAnalyticsController {
  constructor(private readonly analytics: FinanceAnalyticsService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('monthly-revenue')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Revenue by month (last 12)' })
  monthlyRevenue(@Req() req: Request) {
    return this.analytics.monthlyRevenue(this.sub(req));
  }

  @Get('mrr')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Monthly recurring revenue (current vs previous)' })
  mrr(@Req() req: Request) {
    return this.analytics.mrr(this.sub(req));
  }

  @Get('avg-invoice')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Average + median invoice amount' })
  avgInvoice(@Req() req: Request) {
    return this.analytics.avgInvoice(this.sub(req));
  }

  @Get('collection-rate')
  @Roles(...FIN_ROLES, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Collection rate (collected / invoiced)' })
  collectionRate(@Req() req: Request) {
    return this.analytics.collectionRate(this.sub(req));
  }

  @Get('payment-methods')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Payment distribution by method' })
  paymentMethods(@Req() req: Request) {
    return this.analytics.paymentMethods(this.sub(req));
  }

  @Get('payments')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Payment analytics summary, optionally windowed by from/to',
  })
  paymentAnalytics(
    @Req() req: Request,
    @Query() query: PaymentAnalyticsQueryDto,
  ) {
    return this.analytics.paymentAnalytics(this.sub(req), query);
  }
}
