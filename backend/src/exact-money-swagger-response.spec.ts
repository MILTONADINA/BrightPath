import { DECORATORS } from '@nestjs/swagger';
import { AdminCostMetricsController } from './admin/admin-cost-metrics.controller';
import { AdminCostMetricsResponseDto } from './admin/dto/admin-cost-metrics-response.dto';
import { AnalyticsController } from './analytics/analytics.controller';
import { AnalyticsEngagementController } from './analytics/analytics-engagement.controller';
import {
  AnalyticsFinancialTrendResponseDto,
  AnalyticsInsightsRefreshResponseDto,
  AnalyticsInsightsResponseDto,
} from './analytics/dto/analytics-money-response.dto';
import { DashboardStatsResponseDto } from './analytics/dto/dashboard-stats-response.dto';
import { FinancePlatformInvoicesController } from './finance/finance-platform-invoices.controller';
import {
  PlatformInvoiceCurrencyTotalResponseDto,
  PlatformSubscriptionInvoiceRowResponseDto,
  PlatformSubscriptionInvoicesPageResponseDto,
} from './finance/dto/platform-subscription-invoice-response.dto';
import { LabInventoryController } from './lab/lab-inventory.controller';
import {
  LabMaintenanceCreatedResponseDto,
  LabMaintenancePageResponseDto,
  LabMaintenanceResponseDto,
} from './lab/dto/lab-maintenance-response.dto';
import { LibraryCirculationController } from './library/library-circulation.controller';
import { LibraryFinesController } from './library/library-fines.controller';
import { LibraryFinePageResponseDto } from './library/dto/library-fine-page-response.dto';
import { LibraryController } from './library/library.controller';
import {
  LibraryBookResponseDto,
  LibraryBorrowingResponseDto,
  LibraryFineAppealResponseDto,
  LibraryFineObligationResponseDto,
  LibraryFineResponseDto,
  LibraryReturnResponseDto,
  LibraryStatsResponseDto,
} from './library/dto/library-money-response.dto';
import { OwnerAnalyticsController } from './owner/owner-analytics.controller';
import { OwnerBillingController } from './owner/owner-billing.controller';
import { OwnerController } from './owner/owner.controller';
import {
  OwnerAggregatedReportResponseDto,
  OwnerNetworkMetricsResponseDto,
  OwnerNetworkStatsResponseDto,
  OwnerRevenueTrendResponseDto,
} from './owner/dto/owner-money-response.dto';
import { OwnerPlanInstanceDto } from './owner/dto/owner-plan-instance.dto';
import { TransportFuelController } from './transport/transport-fuel.controller';
import { TransportStudentAssignmentsController } from './transport/transport-student-assignments.controller';
import {
  TransportFuelLogResponseDto,
  TransportStatsResponseDto,
} from './transport/dto/transport-money-response.dto';

type ControllerClass = { prototype: Record<string, unknown> };
type DtoClass = { prototype: object };

function response(
  controller: ControllerClass,
  handler: string,
  status: '200' | '201' = '200',
) {
  const responses = Reflect.getMetadata(
    DECORATORS.API_RESPONSE,
    controller.prototype[handler],
  );
  return responses?.[status];
}

function property(dto: DtoClass, field: string) {
  return Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    dto.prototype,
    field,
  );
}

describe('exact-money Swagger response contracts', () => {
  it.each([
    [
      AdminCostMetricsController,
      'costMetrics',
      '200',
      AdminCostMetricsResponseDto,
    ],
    [
      AnalyticsController,
      'getDashboardStats',
      '200',
      DashboardStatsResponseDto,
    ],
    [AnalyticsController, 'getInsights', '200', AnalyticsInsightsResponseDto],
    [
      AnalyticsController,
      'refreshInsights',
      '201',
      AnalyticsInsightsRefreshResponseDto,
    ],
    [
      AnalyticsController,
      'getFinancialTrends',
      '200',
      AnalyticsFinancialTrendResponseDto,
    ],
    [
      LabInventoryController,
      'createMaintenance',
      '201',
      LabMaintenanceCreatedResponseDto,
    ],
    [
      LabInventoryController,
      'findAllMaintenance',
      '200',
      LabMaintenancePageResponseDto,
    ],
    [
      LabInventoryController,
      'completeMaintenance',
      '201',
      LabMaintenanceResponseDto,
    ],
    [
      LibraryCirculationController,
      'returnBook',
      '201',
      LibraryReturnResponseDto,
    ],
    [LibraryFinesController, 'findFines', '200', LibraryFinePageResponseDto],
    [
      LibraryFinesController,
      'assessFine',
      '201',
      LibraryFineObligationResponseDto,
    ],
    [LibraryFinesController, 'fileAppeal', '201', LibraryFineAppealResponseDto],
    [
      LibraryFinesController,
      'decideAppeal',
      '201',
      LibraryFineAppealResponseDto,
    ],
    [LibraryController, 'getStats', '200', LibraryStatsResponseDto],
    [TransportFuelController, 'list', '200', TransportFuelLogResponseDto],
    [TransportFuelController, 'create', '201', TransportFuelLogResponseDto],
    [
      TransportStudentAssignmentsController,
      'getStats',
      '200',
      TransportStatsResponseDto,
    ],
    [OwnerController, 'getNetworkStats', '200', OwnerNetworkStatsResponseDto],
    [
      OwnerController,
      'getAggregatedMetrics',
      '200',
      OwnerNetworkMetricsResponseDto,
    ],
    [
      OwnerAnalyticsController,
      'getAggregatedReport',
      '200',
      OwnerAggregatedReportResponseDto,
    ],
    [OwnerBillingController, 'listPlanInstances', '200', OwnerPlanInstanceDto],
    [
      FinancePlatformInvoicesController,
      'listAll',
      '200',
      PlatformSubscriptionInvoicesPageResponseDto,
    ],
  ] as const)(
    '%s.%s publishes its concrete %s response DTO',
    (controller, handler, status, dto) => {
      expect(response(controller, handler, status)).toMatchObject({
        type: dto,
      });
    },
  );

  it('documents revenue-by-payment-method as an exact-string map', () => {
    const contract = response(
      AnalyticsEngagementController,
      'getRevenueByPaymentMethod',
    );
    expect(contract.schema).toMatchObject({
      type: 'object',
      additionalProperties: {
        type: 'string',
        pattern: '^\\d+\\.\\d{2}$',
      },
    });
  });

  it.each([
    [AdminCostMetricsResponseDto, 'estimatedMonthlyCost'],
    [AnalyticsFinancialTrendResponseDto, 'invoiced'],
    [AnalyticsFinancialTrendResponseDto, 'collected'],
    [AnalyticsFinancialTrendResponseDto, 'outstanding'],
    [LabMaintenanceResponseDto, 'cost'],
    [LibraryBookResponseDto, 'purchase_price'],
    [LibraryBorrowingResponseDto, 'fine_amount'],
    [LibraryReturnResponseDto, 'fineAmount'],
    [LibraryFineResponseDto, 'amount'],
    [LibraryFineObligationResponseDto, 'amount'],
    [LibraryFineAppealResponseDto, 'disputed_amount'],
    [LibraryStatsResponseDto, 'pendingFinesAmount'],
    [TransportFuelLogResponseDto, 'cost'],
    [TransportStatsResponseDto, 'monthlyRevenue'],
    [OwnerNetworkMetricsResponseDto, 'total_revenue'],
    [OwnerNetworkMetricsResponseDto, 'total_invoiced'],
    [OwnerAggregatedReportResponseDto, 'total_revenue'],
    [OwnerRevenueTrendResponseDto, 'amount'],
    [PlatformInvoiceCurrencyTotalResponseDto, 'amount'],
    [PlatformSubscriptionInvoiceRowResponseDto, 'amount'],
  ] as const)('%s.%s documents money as a string', (dto, field) => {
    expect(property(dto, field)).toMatchObject({ type: String });
  });
});
