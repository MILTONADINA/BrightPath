import { Module } from '@nestjs/common';
import { AdmissionsExpiryCronController } from './admissions-expiry-cron.controller';
import { AdmissionsExpiryService } from './admissions-expiry.service';
import {
  ADMISSIONS_ACCOMMODATION_STATE,
  UnevaluatedAccommodationState,
} from './admissions-expiry-hold';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Offer expiry surface (BP-APPLICATION-EXPIRE-001, FR-010). The accommodation
 * port defaults to the fail-closed state: no accommodation source exists, so no
 * offer expires until one is bound to ADMISSIONS_ACCOMMODATION_STATE.
 */
@Module({
  controllers: [AdmissionsExpiryCronController],
  providers: [
    AdmissionsReleaseGuard,
    AdmissionsExpiryService,
    {
      provide: ADMISSIONS_ACCOMMODATION_STATE,
      useClass: UnevaluatedAccommodationState,
    },
  ],
  exports: [AdmissionsExpiryService],
})
export class AdmissionsExpiryModule {}
