import { applyDecorators } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import {
  PlatformConvertedRevenueResponseDto,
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
  PlatformPlanResponseDto,
  PlatformSubscriptionPlanCatalogResponseDto,
  PlatformSubscriptionPlanMutationResponseDto,
} from './dto/platform-plan-response.dto';

export const ApiPlatformStatsResponse = () =>
  applyDecorators(ApiOkResponse({ type: PlatformStatsResponseDto }));

export const ApiPlatformRevenueResponse = () =>
  applyDecorators(ApiOkResponse({ type: PlatformConvertedRevenueResponseDto }));

export const ApiPlatformMetricsResponse = () =>
  applyDecorators(ApiOkResponse({ type: PlatformMetricsResponseDto }));

export const ApiPlatformFailedPaymentsResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformFailedPaymentResponseDto, isArray: true }),
  );

export const ApiPlatformDashboardMetricsResponse = () =>
  applyDecorators(ApiOkResponse({ type: PlatformDashboardMetricsResponseDto }));

export const ApiPlatformMrrResponse = () =>
  applyDecorators(ApiOkResponse({ type: PlatformMrrResponseDto }));

export const ApiPlatformDashboardPaymentIssuesResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformDashboardPaymentIssuesResponseDto }),
  );

export const ApiPlatformMonthlyRevenueResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformMonthlyRevenueResponseDto, isArray: true }),
  );

export const ApiPlatformRevenueByPlanResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformRevenueByPlanResponseDto, isArray: true }),
  );

export const ApiPlatformRevenueByCountryResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformRevenueByCountryResponseDto, isArray: true }),
  );

export const ApiPlatformTopTenantsResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformTopTenantResponseDto, isArray: true }),
  );

export const ApiPlatformOutstandingResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformOutstandingResponseDto, isArray: true }),
  );

export const ApiPlatformPlansResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: PlatformPlanResponseDto, isArray: true }),
  );

export const ApiPlatformSubscriptionPlanCatalogResponse = () =>
  applyDecorators(
    ApiOkResponse({
      type: PlatformSubscriptionPlanCatalogResponseDto,
      isArray: true,
    }),
  );

export const ApiPlatformSubscriptionPlanMutationResponse = () =>
  applyDecorators(
    ApiCreatedResponse({ type: PlatformSubscriptionPlanMutationResponseDto }),
  );
