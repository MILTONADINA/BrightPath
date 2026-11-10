import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsOfferController } from './admissions-offer.controller';
import { AdmissionsOfferService } from './admissions-offer.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Offer issuance surface (BP-ADMISSION-OFFER-ISSUE-001). Kept apart from
 * AdmissionsModule so each admissions row owns its module; the same release
 * guard denies every route here (FR-017).
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [AdmissionsOfferController],
  providers: [AdmissionsReleaseGuard, AdmissionsOfferService],
})
export class AdmissionsOfferModule {}
