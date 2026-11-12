import { Logger, Module } from '@nestjs/common';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import { SecurityProfileVersionService } from './security-profile-version.service';
import { SessionCustodyReadinessService } from './session-custody-readiness.service';
import { LegacyCredentialInventoryService } from './legacy-credential-inventory.service';
import { LegacyCredentialRehearsalService } from './legacy-credential-rehearsal.service';
import { SessionCustodyEvidenceRecorderService } from './session-custody-evidence-recorder.service';
import { setSessionCustodyMetricSink } from './session-custody-metrics.helper';

/** BPA-SESSION-CUSTODY control-plane services. Registers no route. */
@Module({
  providers: [
    CustodyEvidenceReceiptService,
    SecurityProfileVersionService,
    SessionCustodyReadinessService,
    LegacyCredentialInventoryService,
    LegacyCredentialRehearsalService,
    SessionCustodyEvidenceRecorderService,
  ],
  exports: [
    SessionCustodyReadinessService,
    LegacyCredentialInventoryService,
    LegacyCredentialRehearsalService,
    SessionCustodyEvidenceRecorderService,
  ],
})
export class SessionCustodyModule {
  constructor() {
    // Observability signals are emitted as structured log lines (no metrics
    // library or /metrics route exists in the backend).
    const logger = new Logger('SessionCustodyMetrics');
    setSessionCustodyMetricSink((line) => logger.log(line));
  }
}
