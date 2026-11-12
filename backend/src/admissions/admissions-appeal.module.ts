import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsAppealController } from './admissions-appeal.controller';
import { AdmissionsAppealService } from './admissions-appeal.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Admission appeal surface (BP-APPLICATION-APPEAL-001, FR-011). The same release
 * guard denies every route here while FIRST_SCHOOL_PORTAL_V1 does not admit it.
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [AdmissionsAppealController],
  providers: [AdmissionsReleaseGuard, AdmissionsAppealService],
  exports: [AdmissionsAppealService],
})
export class AdmissionsAppealModule {}
