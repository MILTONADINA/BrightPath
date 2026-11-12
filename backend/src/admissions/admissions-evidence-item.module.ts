import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsEvidenceItemController } from './admissions-evidence-item.controller';
import { AdmissionsEvidenceItemService } from './admissions-evidence-item.service';
import {
  ADMISSIONS_EVIDENCE_CUSTODY,
  AdmissionsEvidenceItemReleaseGuard,
  NoAdmissionsEvidenceCustody,
} from './admissions-evidence-item-helper';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * FR-002 evidence responses (BP-APPLICATION-EVIDENCE-REQUEST-AC-001). The custody
 * port is bound to the deny-all NoAdmissionsEvidenceCustody until the file-custody
 * family (private bucket, scanning, signed URLs) is enabled under OWNER-FILE-001;
 * the routes are also refused by both release guards before that.
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [AdmissionsEvidenceItemController],
  providers: [
    AdmissionsReleaseGuard,
    AdmissionsEvidenceItemReleaseGuard,
    AdmissionsEvidenceItemService,
    {
      provide: ADMISSIONS_EVIDENCE_CUSTODY,
      useClass: NoAdmissionsEvidenceCustody,
    },
  ],
})
export class AdmissionsEvidenceItemModule {}
