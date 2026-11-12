import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { AdmissionsReviewController } from './admissions-review.controller';
import { AdmissionsReviewService } from './admissions-review.service';

/**
 * Application review surface (BP-APPLICATION-REVIEW-001). Kept apart from
 * AdmissionsModule so each admissions row owns its module; the same release
 * guard denies every route here (FR-017).
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [AdmissionsReviewController],
  providers: [AdmissionsReleaseGuard, AdmissionsReviewService],
})
export class AdmissionsReviewModule {}
