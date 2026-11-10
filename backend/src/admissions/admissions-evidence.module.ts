import { Module } from '@nestjs/common';
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Evidence-request surface (BP-APPLICATION-EVIDENCE-REQUEST-001). Kept apart
 * from AdmissionsModule so each admissions row owns its own module; every route
 * here is gated by the same release guard (FR-017).
 */
@Module({
  controllers: [AdmissionsEvidenceController],
  providers: [AdmissionsReleaseGuard, AdmissionsEvidenceRequestService],
})
export class AdmissionsEvidenceModule {}
