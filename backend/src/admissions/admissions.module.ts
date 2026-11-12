import { Module } from '@nestjs/common';
import { AdmissionsOfferResponseModule } from './admissions-offer-response.module';
import { AdmissionsWithdrawalModule } from './admissions-withdrawal.module';

/**
 * Admissions surface. Every route is gated by the release profile; no admissions
 * operation is admitted by FIRST_SCHOOL_PORTAL_V1 (FR-017). The offer response
 * (BP-OFFER-RESPOND-001) and application withdrawal (BP-APPLICATION-WITHDRAW-001)
 * rows own their modules and are registered through this one; the former disabled
 * stub controller was replaced by AdmissionsOfferResponseController.
 */
@Module({
  imports: [AdmissionsOfferResponseModule, AdmissionsWithdrawalModule],
})
export class AdmissionsModule {}
