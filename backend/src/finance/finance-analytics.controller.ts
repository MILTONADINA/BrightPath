import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceAnalyticsService } from './finance-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AverageInvoiceAnalyticsResponseDto,
  CollectionRateAnalyticsResponseDto,
  MonthlyRevenueResponseDto,
  MrrAnalyticsResponseDto,
  PaymentAnalyticsResponseDto,
  PaymentMethodAnalyticsResponseDto,
} from './dto/finance-analytics-response.dto';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PRINCIPAL,
  UserRole.PLATFORM_ADMIN,
];

/** Finance dashboard analytics endpoints (all static /finance/analytics/* paths). */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceAnalyticsController {
  constructor(private readonly analytics: FinanceAnalyticsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get('monthly-revenue')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Revenue by month (last 12)' })
  @ApiOkResponse({ type: MonthlyRevenueResponseDto, isArray: true })
  monthlyRevenue(@Req() req: RoleScopedRequest) {
    return this.analytics.monthlyRevenue(this.sub(req), req.organizationScope);
  }

  @Get('mrr')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Monthly recurring revenue (current vs previous)' })
  @ApiOkResponse({ type: MrrAnalyticsResponseDto })
  mrr(@Req() req: RoleScopedRequest) {
    return this.analytics.mrr(this.sub(req), req.organizationScope);
  }

  @Get('avg-invoice')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Average + median invoice amount' })
  @ApiOkResponse({ type: AverageInvoiceAnalyticsResponseDto })
  avgInvoice(@Req() req: RoleScopedRequest) {
    return this.analytics.avgInvoice(this.sub(req), req.organizationScope);
  }

  @Get('collection-rate')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Collection rate (collected / invoiced)' })
  @ApiOkResponse({ type: CollectionRateAnalyticsResponseDto })
  collectionRate(@Req() req: RoleScopedRequest) {
    return this.analytics.collectionRate(this.sub(req), req.organizationScope);
  }

  @Get('payment-methods')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Payment distribution by method' })
  @ApiOkResponse({ type: PaymentMethodAnalyticsResponseDto, isArray: true })
  paymentMethods(@Req() req: RoleScopedRequest) {
    return this.analytics.paymentMethods(this.sub(req), req.organizationScope);
  }

  @Get('payments')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Payment analytics summary, optionally windowed by from/to',
  })
  @ApiOkResponse({ type: PaymentAnalyticsResponseDto })
  paymentAnalytics(
    @Req() req: RoleScopedRequest,
    @Query() query: PaymentAnalyticsQueryDto,
  ) {
    return this.analytics.paymentAnalytics(
      this.sub(req),
      query,
      req.organizationScope,
    );
  }
}
