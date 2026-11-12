import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { AuditController } from './audit.controller';
import { AuditEventsService } from './integrity/audit-events.service';
import { AuditIntegrityService } from './integrity/audit-integrity.service';
import { AuditIntegrityController } from './integrity/audit-integrity.controller';
import { AuditSearchSnapshotController } from './audit-search-snapshot.controller';
import { AuditSearchSnapshotService } from './audit-search-snapshot.service';
import {
  AUDIT_INTEGRITY_VERDICT_SOURCE,
  UnverifiedAuditIntegritySource,
} from './audit-integrity-verdict.helper';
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
    AuditSearchSnapshotController,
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
    AuditSearchSnapshotService,
    // Feature 37 FR-003: until Feature 78 ships a verdict producer, pages
    // report integrity UNVERIFIED and nothing is reported mutated.
    {
      provide: AUDIT_INTEGRITY_VERDICT_SOURCE,
      useClass: UnverifiedAuditIntegritySource,
    },
  ],
  exports: [
    AuditService,
    ProductionSignalService,
    AbuseBudgetService,
    ApiProviderObservabilityCapabilityGuard,
  ],
})
export class AuditModule {}
