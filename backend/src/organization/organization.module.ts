import { Module } from '@nestjs/common';
import { OrganizationController } from './organization.controller';
import { OrganizationReferenceController } from './organization-reference.controller';
import { OrganizationOnboardingController } from './organization-onboarding.controller';
import { OrganizationConfigController } from './organization-config.controller';
import { OrganizationService } from './organization.service';
import { OrganizationConfigService } from './organization-config.service';
import { OrganizationMetricsService } from './organization-metrics.service';
import { OrganizationOnboardingService } from './organization-onboarding.service';
import { OrganizationOnboardingReadService } from './organization-onboarding-read.service';
import { OrganizationInitService } from './organization-init.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    OrganizationController,
    OrganizationReferenceController,
    OrganizationOnboardingController,
    OrganizationConfigController,
  ],
  providers: [
    OrganizationService,
    OrganizationConfigService,
    OrganizationMetricsService,
    OrganizationOnboardingService,
    OrganizationOnboardingReadService,
    OrganizationInitService,
  ],
  exports: [OrganizationService],
})
export class OrganizationModule {}
