import { Module } from '@nestjs/common';
import { PlatformController } from './platform.controller';
import { PlatformPoliciesController } from './platform-policies.controller';
import { PlatformTenantsController } from './platform-tenants.controller';
import { PlatformTenantRestrictionsController } from './platform-tenant-restrictions.controller';
import { PlatformTenantRestrictionsService } from './platform-tenant-restrictions.service';
import { PlatformQuotaReservationsController } from './platform-quota-reservations.controller';
import { PlatformQuotaReservationsService } from './platform-quota-reservations.service';
import { PlatformSubscriptionsController } from './platform-subscriptions.controller';
import { PlatformAdminController } from './platform-admin.controller';
import { PlatformSystemController } from './platform-system.controller';
import { PlatformInsightsController } from './platform-insights.controller';
import { PlatformRevenueController } from './platform-revenue.controller';
import { PlatformBulkController } from './platform-bulk.controller';
import { PlatformHodAuditController } from './platform-hod-audit.controller';
import { PlatformTenantDomainController } from './platform-tenant-domain.controller';
import { PlatformTenantDomainService } from './platform-tenant-domain.service';
import { DnsDomainProofReader } from './platform-tenant-domain-proof.reader';
import { PlatformService } from './platform.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformInsightsService } from './platform-insights.service';
import { PlatformRevenueService } from './platform-revenue.service';
import { PlatformRevenueSeriesService } from './platform-revenue-series.service';
import { PlatformRevenueBillingService } from './platform-revenue-billing.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformTenantPrincipalService } from './platform-tenant-principal.service';
import { PlatformTenantAnalyticsService } from './platform-tenant-analytics.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { PlatformBillingService } from './platform-billing.service';
import { PlatformSystemService } from './platform-system.service';
import { PlatformAuditJobsService } from './platform-audit-jobs.service';
import { PlatformPoliciesService } from './platform-policies.service';
import { PlatformSettingsService } from './platform-settings.service';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PlatformSettingsItemsController } from './platform-settings-items.controller';
import { PlatformWebhookTestService } from './platform-webhook-test.service';
import { PlatformIntegrationHealthService } from './platform-integration-health.service';
import { PlatformPublicSettingsService } from './platform-public-settings.service';
import { PlatformTransfersService } from './platform-transfers.service';
import { PlatformBulkService } from './platform-bulk.service';
import { PlatformHodAuditService } from './platform-hod-audit.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    PlatformSettingsItemsController,
    PlatformController,
    PlatformPoliciesController,
    PlatformTenantsController,
    PlatformTenantRestrictionsController,
    PlatformQuotaReservationsController,
    PlatformTenantDomainController,
    PlatformSubscriptionsController,
    PlatformAdminController,
    PlatformSystemController,
    PlatformInsightsController,
    PlatformRevenueController,
    PlatformBulkController,
    PlatformHodAuditController,
  ],
  providers: [
    PlatformService,
    PlatformStatsService,
    PlatformInsightsService,
    PlatformRevenueService,
    PlatformRevenueSeriesService,
    PlatformRevenueBillingService,
    PlatformRevenueFxService,
    // Registered locally rather than imported from BillingModule: it is a
    // stateless read-only reader over currency_rates, so a module-scoped
    // instance is equivalent and the platform module stays decoupled from the
    // whole billing subsystem (controllers, Stripe wiring, …).
    BillingCurrencyRatesService,
    PlatformTenantsService,
    PlatformTenantRestrictionsService,
    PlatformQuotaReservationsService,
    PlatformTenantDomainService,
    DnsDomainProofReader,
    PlatformTenantPrincipalService,
    PlatformTenantAnalyticsService,
    SubscriptionCacheService,
    PlatformBillingService,
    PlatformSystemService,
    PlatformAuditJobsService,
    PlatformPoliciesService,
    PlatformSettingsService,
    PlatformSettingsJsonService,
    PlatformWebhookTestService,
    PlatformIntegrationHealthService,
    PlatformPublicSettingsService,
    PlatformTransfersService,
    PlatformBulkService,
    PlatformHodAuditService,
  ],
  exports: [PlatformService],
})
export class PlatformModule {}
