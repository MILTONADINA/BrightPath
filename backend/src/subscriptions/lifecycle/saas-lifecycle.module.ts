import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ReleaseOperationGuard } from '../release/release-operation.guard';
import { ReleaseOperationsController } from '../release/release-operations.controller';
import { SaasCancellationController } from './saas-cancellation.controller';
import { SaasCancellationService } from './saas-cancellation.service';
import { SaasCollectionService } from './saas-collection.service';
import { SaasLifecycleReadService } from './saas-lifecycle-read.service';
import { SaasOperatorQueueController } from './saas-operator-queue.controller';
import { SaasPastDueService } from './saas-past-due.service';
import { SaasProviderHealthAdapter } from './saas-provider-health.adapter';
import { SaasReactivationDependencyAdapter } from './saas-reactivation-dependency.adapter';
import { SaasReactivationService } from './saas-reactivation.service';
import { SaasRenewalPlatformController } from './saas-renewal-platform.controller';
import { SaasRenewalService } from './saas-renewal.service';
import { SaasStandingPlatformController } from './saas-standing-platform.controller';
import { SaasStandingTenantController } from './saas-standing-tenant.controller';
import { SaasTermQueryService } from './saas-term-query.service';

/**
 * Feature 93 SaaS lifecycle and release-operation module. Every route here is
 * bound to a catalogue operation that the active release profile does not
 * admit, so the module's presence makes nothing reachable (FR-003).
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    SaasRenewalPlatformController,
    SaasStandingPlatformController,
    SaasOperatorQueueController,
    SaasStandingTenantController,
    SaasCancellationController,
    ReleaseOperationsController,
  ],
  providers: [
    ReleaseOperationGuard,
    SaasRenewalService,
    SaasTermQueryService,
    SaasLifecycleReadService,
    SaasCollectionService,
    SaasPastDueService,
    SaasCancellationService,
    SaasReactivationService,
    SaasProviderHealthAdapter,
    SaasReactivationDependencyAdapter,
  ],
  exports: [ReleaseOperationGuard],
})
export class SaasLifecycleModule {}
