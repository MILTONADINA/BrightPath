import { Module } from '@nestjs/common';
import { AdmissionsApplicationReadModule } from './admissions-application-read.module';
import { AdmissionsEvidenceItemModule } from './admissions-evidence-item.module';
import { AdmissionsOutboxRelayModule } from './admissions-outbox-relay.module';
import { AdmissionsOfferResponseModule } from './admissions-offer-response.module';
import { AdmissionsWithdrawalModule } from './admissions-withdrawal.module';
import { AdmissionsPolicyPublicationService } from './admissions-policy-publication.service';

/**
 * Admissions surface. Every route is gated by the release profile; no admissions
 * operation is admitted by FIRST_SCHOOL_PORTAL_V1 (FR-017). The offer response
 * (BP-OFFER-RESPOND-001) and application withdrawal (BP-APPLICATION-WITHDRAW-001)
 * rows own their modules and are registered through this one; the former disabled
 * stub controller was replaced by AdmissionsOfferResponseController. The read side
 * (applications queue, read model, reviewer packet, lead follow-up history) is
 * AdmissionsApplicationReadModule. The FR-021 notice relay cron is
 * AdmissionsOutboxRelayModule. Evidence response items in private file custody
 * (FR-002, BP-APPLICATION-EVIDENCE-REQUEST-001) are AdmissionsEvidenceItemModule.
 */
@Module({
  // Internal publishers only: no route, catalogue entry or release admission.
  providers: [AdmissionsPolicyPublicationService],
  imports: [
    AdmissionsOfferResponseModule,
    AdmissionsWithdrawalModule,
    AdmissionsApplicationReadModule,
    AdmissionsOutboxRelayModule,
    AdmissionsEvidenceItemModule,
  ],
})
export class AdmissionsModule {}
