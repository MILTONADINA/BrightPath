import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger';
import { PlatformController } from './platform.controller';
import { PlatformInsightsController } from './platform-insights.controller';
import { PlatformRevenueController } from './platform-revenue.controller';
import { PlatformTenantsController } from './platform-tenants.controller';
import { PlatformSubscriptionsController } from './platform-subscriptions.controller';
import {
  PlatformConvertedRevenueResponseDto,
  PlatformCurrencyBucketResponseDto,
  PlatformDashboardMetricsResponseDto,
  PlatformFailedPaymentResponseDto,
  PlatformMetricsResponseDto,
  PlatformMrrResponseDto,
  PlatformStatsResponseDto,
} from './dto/platform-metrics-response.dto';
import {
  PlatformDashboardPaymentIssuesResponseDto,
  PlatformMonthlyRevenueResponseDto,
  PlatformOutstandingResponseDto,
  PlatformRevenueByCountryResponseDto,
  PlatformRevenueByPlanResponseDto,
  PlatformTopTenantResponseDto,
} from './dto/platform-revenue-response.dto';
import {
  PlatformPlanPricingResponseDto,
  PlatformPlanResponseDto,
  PlatformSubscriptionPlanCatalogResponseDto,
  PlatformSubscriptionPlanMutationResponseDto,
} from './dto/platform-plan-response.dto';

type ControllerClass = { prototype: Record<string, unknown> };

function responseMetadata(
  controller: ControllerClass,
  handler: string,
  status = '200',
) {
  const responses = Reflect.getMetadata(
    DECORATORS.API_RESPONSE,
    controller.prototype[handler],
  );
  return responses?.[status];
}

function propertyMetadata(dto: ControllerClass, field: string) {
  return Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    dto.prototype,
    field,
  );
}

describe('platform exact-money HTTP response contracts', () => {
  it.each([
    [PlatformController, 'getPlatformStats', 'stats', RequestMethod.GET],
    [PlatformController, 'getPlatformRevenue', 'revenue', RequestMethod.GET],
    [PlatformController, 'getPlatformMetrics', 'metrics', RequestMethod.GET],
    [
      PlatformController,
      'getPaymentIssues',
      'payment-issues',
      RequestMethod.GET,
    ],
    [
      PlatformInsightsController,
      'getDashboardMetrics',
      'dashboard/metrics',
      RequestMethod.GET,
    ],
    [PlatformInsightsController, 'getMrr', 'revenue/mrr', RequestMethod.GET],
    [
      PlatformRevenueController,
      'getPaymentIssues',
      'dashboard/payment-issues',
      RequestMethod.GET,
    ],
    [
      PlatformRevenueController,
      'getMonthlyRevenue',
      'revenue/monthly',
      RequestMethod.GET,
    ],
    [
      PlatformRevenueController,
      'getRevenueByPlan',
      'revenue/by-plan',
      RequestMethod.GET,
    ],
    [
      PlatformRevenueController,
      'getRevenueByCountry',
      'revenue/by-country',
      RequestMethod.GET,
    ],
    [
      PlatformRevenueController,
      'getTopTenants',
      'revenue/top-tenants',
      RequestMethod.GET,
    ],
    [
      PlatformRevenueController,
      'getOutstanding',
      'revenue/outstanding',
      RequestMethod.GET,
    ],
    [PlatformTenantsController, 'getAllPlans', 'plans', RequestMethod.GET],
    [
      PlatformTenantsController,
      'getSubscriptionPlans',
      'subscription-plans',
      RequestMethod.GET,
    ],
    [
      PlatformSubscriptionsController,
      'upsertSubscriptionPlan',
      'subscription-plans',
      RequestMethod.POST,
    ],
  ] as const)(
    '%s.%s retains the /platform/%s route and request method',
    (controller, handler, path, method) => {
      expect(Reflect.getMetadata(PATH_METADATA, controller)).toBe('platform');
      expect(
        Reflect.getMetadata(PATH_METADATA, controller.prototype[handler]),
      ).toBe(path);
      expect(
        Reflect.getMetadata(METHOD_METADATA, controller.prototype[handler]),
      ).toBe(method);
    },
  );

  it.each([
    [PlatformController, 'getPlatformStats', PlatformStatsResponseDto, false],
    [
      PlatformController,
      'getPlatformRevenue',
      PlatformConvertedRevenueResponseDto,
      false,
    ],
    [
      PlatformController,
      'getPlatformMetrics',
      PlatformMetricsResponseDto,
      false,
    ],
    [
      PlatformController,
      'getPaymentIssues',
      PlatformFailedPaymentResponseDto,
      true,
    ],
    [
      PlatformInsightsController,
      'getDashboardMetrics',
      PlatformDashboardMetricsResponseDto,
      false,
    ],
    [PlatformInsightsController, 'getMrr', PlatformMrrResponseDto, false],
    [
      PlatformRevenueController,
      'getPaymentIssues',
      PlatformDashboardPaymentIssuesResponseDto,
      false,
    ],
    [
      PlatformRevenueController,
      'getMonthlyRevenue',
      PlatformMonthlyRevenueResponseDto,
      true,
    ],
    [
      PlatformRevenueController,
      'getRevenueByPlan',
      PlatformRevenueByPlanResponseDto,
      true,
    ],
    [
      PlatformRevenueController,
      'getRevenueByCountry',
      PlatformRevenueByCountryResponseDto,
      true,
    ],
    [
      PlatformRevenueController,
      'getTopTenants',
      PlatformTopTenantResponseDto,
      true,
    ],
    [
      PlatformRevenueController,
      'getOutstanding',
      PlatformOutstandingResponseDto,
      true,
    ],
    [PlatformTenantsController, 'getAllPlans', PlatformPlanResponseDto, true],
    [
      PlatformTenantsController,
      'getSubscriptionPlans',
      PlatformSubscriptionPlanCatalogResponseDto,
      true,
    ],
  ] as const)(
    '%s.%s publishes its concrete 200 response shape',
    (controller, handler, dto, isArray) => {
      expect(responseMetadata(controller, handler)).toMatchObject({
        type: dto,
        isArray,
      });
    },
  );

  it('documents plan upsert as the unchanged POST 201 command response', () => {
    expect(
      responseMetadata(
        PlatformSubscriptionsController,
        'upsertSubscriptionPlan',
        '201',
      ),
    ).toMatchObject({
      type: PlatformSubscriptionPlanMutationResponseDto,
      isArray: false,
    });
    expect(
      responseMetadata(
        PlatformSubscriptionsController,
        'upsertSubscriptionPlan',
        '200',
      ),
    ).toBeUndefined();
  });

  it.each([
    [PlatformCurrencyBucketResponseDto, 'revenue'],
    [PlatformConvertedRevenueResponseDto, 'revenue'],
    [PlatformStatsResponseDto, 'monthlyRevenue'],
    [PlatformMetricsResponseDto, 'total_revenue'],
    [PlatformMetricsResponseDto, 'mrr'],
    [PlatformMetricsResponseDto, 'arr'],
    [PlatformFailedPaymentResponseDto, 'amount'],
    [PlatformDashboardMetricsResponseDto, 'revenueThisMonth'],
    [PlatformMrrResponseDto, 'current_mrr'],
    [PlatformMrrResponseDto, 'previous_mrr'],
    [PlatformMrrResponseDto, 'projected_arr'],
    [PlatformMonthlyRevenueResponseDto, 'revenue'],
    [PlatformMonthlyRevenueResponseDto, 'new_revenue'],
    [PlatformMonthlyRevenueResponseDto, 'churned_revenue'],
    [PlatformRevenueByPlanResponseDto, 'revenue'],
    [PlatformRevenueByCountryResponseDto, 'revenue'],
    [PlatformTopTenantResponseDto, 'monthlyRevenue'],
    [PlatformTopTenantResponseDto, 'revenue'],
    [PlatformOutstandingResponseDto, 'amount'],
    [PlatformPlanPricingResponseDto, 'monthly'],
    [PlatformPlanPricingResponseDto, 'annual'],
    [PlatformSubscriptionPlanCatalogResponseDto, 'price'],
  ] as const)(
    '%s.%s is documented as exact fixed-decimal money',
    (dto, field) => {
      expect(propertyMetadata(dto, field)).toMatchObject({
        type: String,
        pattern: '^-?\\d+\\.\\d{2}$',
      });
    },
  );

  it.each([
    [PlatformMetricsResponseDto, 'churn_rate'],
    [PlatformMetricsResponseDto, 'growth_rate'],
    [PlatformMrrResponseDto, 'growth_rate'],
    [PlatformRevenueByPlanResponseDto, 'percentage'],
    [PlatformRevenueByCountryResponseDto, 'percentage'],
  ] as const)('%s.%s remains a dimensionless JSON number', (dto, field) => {
    expect(propertyMetadata(dto, field)).toMatchObject({ type: Number });
  });
});
