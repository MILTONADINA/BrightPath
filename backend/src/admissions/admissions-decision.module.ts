import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsDecisionController } from './admissions-decision.controller';
import { AdmissionsDecisionService } from './admissions-decision.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Admission decision surface (BP-ADMISSION-DECIDE-001). Kept apart from
 * AdmissionsModule so each admissions row owns its module; the same release
 * guard denies every route here (FR-017).
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [AdmissionsDecisionController],
  providers: [AdmissionsReleaseGuard, AdmissionsDecisionService],
})
export class AdmissionsDecisionModule {}
