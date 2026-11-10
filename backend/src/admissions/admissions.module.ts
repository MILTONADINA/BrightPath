import { Module } from '@nestjs/common';
import { AdmissionsController } from './admissions.controller';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Admissions surface. Every route is gated by the release profile; no
 * admissions operation is admitted by FIRST_SCHOOL_PORTAL_V1 (FR-017).
 */
@Module({
  controllers: [AdmissionsController],
  providers: [AdmissionsReleaseGuard],
})
export class AdmissionsModule {}
