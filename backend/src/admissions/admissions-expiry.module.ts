import { Module } from '@nestjs/common';
import { AdmissionsExpiryService } from './admissions-expiry.service';

/**
 * Offer expiry job surface (BP-APPLICATION-EXPIRE-001, FR-010). A server-side
 * service with no HTTP route: the feature's API table lists expiry as a system
 * job, so no release-gated controller exists for it.
 */
@Module({
  providers: [AdmissionsExpiryService],
  exports: [AdmissionsExpiryService],
})
export class AdmissionsExpiryModule {}
