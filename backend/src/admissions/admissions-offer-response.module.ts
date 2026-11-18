import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsOfferResponseController } from './admissions-offer-response.controller';
import { AdmissionsOfferResponseService } from './admissions-offer-response.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { AdmissionsRespondentAuthorityModule } from './admissions-respondent-authority';

/**
 * Offer response surface (BP-OFFER-RESPOND-001). Its own module so each
 * admissions row owns one; the release guard denies the route (FR-017) and the
 * respondent authority binding denies every principal until feature 05 binds a
 * reviewed applicant authority source.
 */
@Module({
  imports: [
    AdmissionsCapabilityGrantsModule,
    AdmissionsRespondentAuthorityModule,
  ],
  controllers: [AdmissionsOfferResponseController],
  providers: [AdmissionsReleaseGuard, AdmissionsOfferResponseService],
})
export class AdmissionsOfferResponseModule {}
