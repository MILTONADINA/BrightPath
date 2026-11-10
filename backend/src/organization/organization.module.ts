import { Module } from '@nestjs/common';
import { OrganizationController } from './organization.controller';
import { OrganizationReferenceController } from './organization-reference.controller';
import { OrganizationOnboardingController } from './organization-onboarding.controller';
import { OrganizationConfigController } from './organization-config.controller';
import { OrganizationDetailController } from './organization-detail.controller';
import { OrganizationSchoolController } from './organization-school.controller';
import { OrganizationSchoolMoveController } from './organization-school-move.controller';
import { OrganizationStaffTransferController } from './organization-staff-transfer.controller';
import { OrganizationStaffTransferService } from './organization-staff-transfer.service';
import { OrganizationBillingController } from './organization-billing.controller';
import { OrganizationTaxConfigController } from './organization-tax-config.controller';
import { OrganizationDunningController } from './organization-dunning.controller';
import { OrganizationFeatureFlagsController } from './organization-feature-flags.controller';
import { OrganizationBillingReadController } from './organization-billing-read.controller';
import { OrganizationBillingWriteController } from './organization-billing-write.controller';
import { OrganizationSettingsController } from './organization-settings.controller';
import { OrganizationTranslationsController } from './organization-translations.controller';
import { OrganizationBillingReadService } from './organization-billing-read.service';
import { OrganizationBillingWriteService } from './organization-billing-write.service';
import { OrganizationSettingsReadService } from './organization-settings-read.service';
import { OrganizationTranslationsWriteService } from './organization-translations-write.service';
import { OrganizationService } from './organization.service';
import { OrganizationPlanWriteService } from './organization-plan-write.service';
import { OrganizationTransferWriteService } from './organization-transfer-write.service';
import { OrganizationFeatureFlagsService } from './organization-feature-flags.service';
import { OrganizationConfigService } from './organization-config.service';
import { OrganizationConfigWriteService } from './organization-config-write.service';
import { OrganizationDetailService } from './organization-detail.service';
import { OrganizationMetricsService } from './organization-metrics.service';
import { OrganizationSchoolWriteService } from './organization-school-write.service';
import { OrganizationOnboardingService } from './organization-onboarding.service';
import { OrganizationOnboardingReadService } from './organization-onboarding-read.service';
import { OrganizationInitService } from './organization-init.service';
import { OrganizationDunningService } from './organization-dunning.service';
import { OrganizationTaxConfigService } from './organization-tax-config.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { PrismaModule } from '../prisma/prisma.module';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';
import { OrganizationPlanCheckoutService } from './organization-plan-checkout.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    OrganizationController,
    OrganizationReferenceController,
    OrganizationOnboardingController,
    OrganizationConfigController,
    OrganizationDetailController,
    OrganizationSchoolController,
    OrganizationSchoolMoveController,
    OrganizationStaffTransferController,
    OrganizationBillingController,
    OrganizationTaxConfigController,
    OrganizationDunningController,
    OrganizationFeatureFlagsController,
    OrganizationBillingReadController,
    OrganizationBillingWriteController,
    OrganizationSettingsController,
    OrganizationTranslationsController,
  ],
  providers: [
    OrganizationService,
    OrganizationConfigService,
    OrganizationConfigWriteService,
    OrganizationDetailService,
    OrganizationMetricsService,
    OrganizationStaffTransferService,
    OrganizationSchoolWriteService,
    OrganizationOnboardingService,
    OrganizationOnboardingReadService,
    OrganizationInitService,
    OrganizationPlanWriteService,
    OrganizationTransferWriteService,
    OrganizationFeatureFlagsService,
    OrganizationDunningService,
    OrganizationTaxConfigService,
    SubscriptionCacheService,
    OrganizationBillingReadService,
    OrganizationBillingWriteService,
    OrganizationSettingsReadService,
    OrganizationTranslationsWriteService,
    OrganizationTenantRootGuard,
    OrganizationPlanCheckoutService,
  ],
  exports: [OrganizationService, OrganizationDunningService],
})
export class OrganizationModule {}
