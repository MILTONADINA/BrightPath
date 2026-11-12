import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { AuditController } from './audit.controller';
import { AuditEventsService } from './integrity/audit-events.service';
import { AuditIntegrityService } from './integrity/audit-integrity.service';
import { AuditIntegrityController } from './integrity/audit-integrity.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ProductionSignalService } from './production-signal.service';
import { ApiProviderObservabilityService } from './api-provider-observability.service';
import { ApiProviderObservabilityController } from './api-provider-observability.controller';
import { ApiProviderObservabilityCapabilityGuard } from './api-provider-observability-capability.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';

@Global()
@Module({
  imports: [PrismaModule],
  // Feature 15 (FR-002): GET /audit/events and GET /platform/audit/integrity.
  controllers: [
    AuditController,
    ApiProviderObservabilityController,
    AuditIntegrityController,
  ],
  providers: [
    AuditService,
    AuditSearchService,
    ProductionSignalService,
    AbuseBudgetService,
    ApiProviderObservabilityService,
    ApiProviderObservabilityCapabilityGuard,
    AuditEventsService,
    AuditIntegrityService,
  ],
  exports: [
    AuditService,
    ProductionSignalService,
    AbuseBudgetService,
    ApiProviderObservabilityCapabilityGuard,
  ],
})
export class AuditModule {}
