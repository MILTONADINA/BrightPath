import { Module } from '@nestjs/common';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import { SecurityProfileVersionService } from './security-profile-version.service';
import { SessionCustodyReadinessService } from './session-custody-readiness.service';
import { LegacyCredentialInventoryService } from './legacy-credential-inventory.service';

/** BPA-SESSION-CUSTODY control-plane services. Registers no route. */
@Module({
  providers: [
    CustodyEvidenceReceiptService,
    SecurityProfileVersionService,
    SessionCustodyReadinessService,
    LegacyCredentialInventoryService,
  ],
  exports: [SessionCustodyReadinessService, LegacyCredentialInventoryService],
})
export class SessionCustodyModule {}
