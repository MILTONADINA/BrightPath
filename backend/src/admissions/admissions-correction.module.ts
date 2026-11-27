import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsCorrectionController } from './admissions-correction.controller';
import { AdmissionsCorrectionService } from './admissions-correction.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Application correction surface (BP-APPLICATION-CORRECT-001, FR-008). Kept apart
 * from AdmissionsModule so each admissions row owns its module; the same release
 * guard denies every route here (FR-017).
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [AdmissionsCorrectionController],
  providers: [AdmissionsReleaseGuard, AdmissionsCorrectionService],
})
export class AdmissionsCorrectionModule {}
