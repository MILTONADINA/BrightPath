import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { AuditController } from './audit.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ProductionSignalService } from './production-signal.service';
import { ApiProviderObservabilityService } from './api-provider-observability.service';
import { ApiProviderObservabilityController } from './api-provider-observability.controller';
import { ApiProviderObservabilityCapabilityGuard } from './api-provider-observability-capability.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [AuditController, ApiProviderObservabilityController],
  providers: [
    AuditService,
    AuditSearchService,
    ProductionSignalService,
    AbuseBudgetService,
    ApiProviderObservabilityService,
    ApiProviderObservabilityCapabilityGuard,
  ],
  exports: [
    AuditService,
    ProductionSignalService,
    AbuseBudgetService,
    ApiProviderObservabilityCapabilityGuard,
  ],
})
export class AuditModule {}
