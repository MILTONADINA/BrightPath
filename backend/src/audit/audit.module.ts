import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { OperationEvidencePublicationsController } from './operation-evidence-publications.controller';
import { OperationEvidencePublicationService } from './operation-evidence-publication.service';
import { OperationEvidencePublicationReader } from './operation-evidence-publication-reader.service';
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
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  ABSENT_OPERATION_EVIDENCE_PIPELINE,
  OPERATION_EVIDENCE_PIPELINE,
  operationEvidenceCollectorsFrom,
} from './operation-evidence-collectors.helper';
import { OPERATION_EVIDENCE_COLLECTORS } from './operation-evidence-publication.helper';
import { ProductionSignalService } from './production-signal.service';
import { ApiProviderObservabilityService } from './api-provider-observability.service';
import { ApiProviderObservabilityController } from './api-provider-observability.controller';
import { ApiProviderObservabilityCapabilityGuard } from './api-provider-observability-capability.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { InstalledOperatorRosterSource } from '../auth/role-grants/operator-roster.source';
import { SecurityAuditController } from './security-audit.controller';
import { AuditVerifyController } from './audit-verify.controller';
import { AuditAccessGrantsController } from './audit-access-grants.controller';
import { AuditIntegrityCronController } from './audit-integrity-cron.controller';
import { AuditExportService } from './audit-export.service';
import { AuditVerifyService } from './audit-verify.service';
import { AuditAccessGrantService } from './audit-access-grant.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { AuditDisclosureGuard } from './audit-disclosure.guard';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  unavailableAuditCheckpointMirror,
  unavailableAuditCheckpointSigner,
} from './audit-checkpoint.port';
import { SECURITY_AUDIT_CAPABILITY_SOURCE } from '../common/capabilities/security-audit.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { storedSecurityAuditCapabilities } from './security-audit-grant.helper';

@Global()
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  // Feature 15 (FR-002): GET /audit/events and GET /platform/audit/integrity.
  controllers: [
    AuditController,
    ApiProviderObservabilityController,
    AuditIntegrityController,
    AuditSearchSnapshotController,
    SecurityAuditController,
    AuditVerifyController,
    AuditAccessGrantsController,
    // FR-008 scheduled integrity pass (Vercel Cron, CRON_SECRET).
    AuditIntegrityCronController,
    OperationEvidencePublicationsController,
  ],
  providers: [
    // Feature 55 FR-014: collectors are the school-named people. No pipeline
    // is bound, so publication is refused; a named collector may list.
    {
      provide: OPERATION_EVIDENCE_PIPELINE,
      useValue: ABSENT_OPERATION_EVIDENCE_PIPELINE,
    },
    {
      provide: OPERATION_EVIDENCE_COLLECTORS,
      useFactory: operationEvidenceCollectorsFrom,
      inject: [NamedApproverService, OPERATION_EVIDENCE_PIPELINE],
    },
    OperationEvidencePublicationService,
    OperationEvidencePublicationReader,
    AuditService,
    AuditSearchService,
    ProductionSignalService,
    AbuseBudgetService,
    ApiProviderObservabilityService,
    ApiProviderObservabilityCapabilityGuard,
    // Feature 30 FR-091: the installed signed roster; absent or unverified refuses.
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useClass: InstalledOperatorRosterSource,
    },
    { provide: OPERATOR_ROSTER_MARK, useClass: PrismaOperatorRosterMark },
    AuditEventsService,
    AuditIntegrityService,
    AuditSearchSnapshotService,
    // Feature 37 FR-003: until Feature 78 ships a verdict producer, pages
    // report integrity UNVERIFIED and nothing is reported mutated.
    {
      provide: AUDIT_INTEGRITY_VERDICT_SOURCE,
      useClass: UnverifiedAuditIntegritySource,
    },
    AuditExportService,
    AuditVerifyService,
    AuditAccessGrantService,
    AuditIntegrityAlertService,
    AuditDisclosureGuard,
    // Feature 78: custody fails closed until provisioned; audit authority is
    // the stored school grant or the signed roster duty, never a role.
    {
      provide: AUDIT_CHECKPOINT_SIGNER,
      useValue: unavailableAuditCheckpointSigner,
    },
    {
      provide: AUDIT_CHECKPOINT_MIRROR,
      useValue: unavailableAuditCheckpointMirror,
    },
    {
      provide: SECURITY_AUDIT_CAPABILITY_SOURCE,
      useFactory: storedSecurityAuditCapabilities,
      inject: [PrismaService, OPERATOR_ROSTER_SOURCE, OPERATOR_ROSTER_MARK],
    },
  ],
  exports: [
    AuditService,
    ProductionSignalService,
    AbuseBudgetService,
    AuditDisclosureGuard,
    SECURITY_AUDIT_CAPABILITY_SOURCE,
  ],
})
export class AuditModule {}
