/**
 * Every module wave b added or changed (security operations and audit
 * lifecycles, report-card delivery, offline custody). Importing it registers
 * the security governance, security profile and redirect allowlist modules,
 * which nothing else imports; the rest are already registered. It enables
 * nothing: each new operation is catalogued and admitted by no manifest.
 */
import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { AuditModule } from '../audit/audit.module';
import { RedirectAllowlistLifecycleModule } from '../common/security-content/redirect-allowlist-lifecycle.module';
import { SecurityContentModule } from '../common/security-content/security-content.module';
import { SecurityProfileLifecycleModule } from '../common/session-custody/security-profile-lifecycle.module';
import { OfflineModule } from '../offline/offline.module';
import { ReportCardDeliveryModule } from '../record-boundaries/report-cards/report-card-delivery.module';
import { RecordBoundariesReportCardIssuesModule } from '../record-boundaries/report-cards/report-card-issues.module';
import { SecurityGovernanceModule } from '../security-ops/security-governance.module';
import { SecurityOpsModule } from '../security-ops/security-ops.module';
import { SyncModule } from '../sync/sync.module';

@Module({
  imports: [
    ApproverGrantsModule,
    AuditModule,
    OfflineModule,
    RecordBoundariesReportCardIssuesModule,
    RedirectAllowlistLifecycleModule,
    ReportCardDeliveryModule,
    SecurityContentModule,
    SecurityGovernanceModule,
    SecurityOpsModule,
    SecurityProfileLifecycleModule,
    SyncModule,
  ],
})
export class WaveBWiringModule {}
