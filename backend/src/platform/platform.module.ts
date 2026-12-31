import { Module } from '@nestjs/common';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { OwnerContractController } from './owner-contract.controller';
import { PlatformController } from './platform.controller';
import { OperatorGrantPriceListAuthority } from '../platform-pricing/price-list-authority';
import { PlanEntitlementController } from './plan-entitlement.controller';
import { PlanEntitlementService } from './plan-entitlement.service';
import { FullPlatformCoverageController } from './full-platform-coverage.controller';
import {
  FULL_PLATFORM_COVERAGE_REGISTER_PROVIDER,
  FullPlatformCoverageService,
} from './full-platform-coverage.service';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { PlatformPoliciesController } from './platform-policies.controller';
import { PlatformTenantsController } from './platform-tenants.controller';
import { PlatformSubscriptionsController } from './platform-subscriptions.controller';
import { PlatformAdminController } from './platform-admin.controller';
import { PlatformSystemController } from './platform-system.controller';
import { PlatformInsightsController } from './platform-insights.controller';
import { PlatformRevenueController } from './platform-revenue.controller';
import { PlatformBulkController } from './platform-bulk.controller';
import { PlatformHodAuditController } from './platform-hod-audit.controller';
import { PlatformReleaseReadinessController } from './platform-release-readiness.controller';
import { PlatformReleaseReadinessReader } from './platform-release-readiness.helper';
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
import { SessionCustodyModule } from '../common/session-custody/session-custody.module';
import { PlatformTenantLifecycleModule } from './tenant-lifecycle/platform-tenant-lifecycle.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { CataloguePublicationService } from './catalogue-publication.service';
import { NamedPublicationReview } from './catalogue-named-review.helper';
import { DatabasePublicationSource } from './catalogue-publication-source.helper';
import {
  PUBLICATION_REVIEW_PORT,
  PUBLICATION_SOURCE_PORT,
} from './catalogue-publication.types';

@Module({
  // SlugClaimService: tenant create reserves + confirms its slug claim (FR-024).
  // The lifecycle module imports nothing from PlatformModule (no cycle).
  imports: [
    PrismaModule,
    SessionCustodyModule,
    PlatformTenantLifecycleModule,
    ApproverGrantsModule,
    RoleGrantsModule,
  ],
  controllers: [
    // Feature 61 coverage reads first so no `platform/:param` route shadows them.
    FullPlatformCoverageController,
    PlatformSettingsItemsController,
    PlanEntitlementController,
    OwnerContractController,
    PlatformController,
    PlatformPoliciesController,
    PlatformTenantsController,
    PlatformSubscriptionsController,
    PlatformAdminController,
    PlatformSystemController,
    PlatformInsightsController,
    PlatformRevenueController,
    PlatformBulkController,
    PlatformHodAuditController,
    PlatformReleaseReadinessController,
  ],
  providers: [
    OperatorGrantPriceListAuthority,
    PlanEntitlementService,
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
    FullPlatformCoverageService,
    FULL_PLATFORM_COVERAGE_REGISTER_PROVIDER,
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    PlatformReleaseReadinessReader,
    // Reviewed catalogue publications: no route. The persisted source serves
    // the noncommercial families; the commercial price list stays unbound.
    CataloguePublicationService,
    NamedPublicationReview,
    { provide: PUBLICATION_REVIEW_PORT, useExisting: NamedPublicationReview },
    { provide: PUBLICATION_SOURCE_PORT, useClass: DatabasePublicationSource },
  ],
  exports: [PlatformService, CataloguePublicationService],
})
export class PlatformModule {}
