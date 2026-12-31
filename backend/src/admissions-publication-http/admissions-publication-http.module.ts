import { Module } from '@nestjs/common';
import { AdmissionsPolicyPublicationModule } from '../admissions/admissions-policy-publication.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CapacityPublicationController } from './capacity-publication.controller';
import { EvidenceCriteriaPublicationController } from './evidence-criteria-publication.controller';
import { ExpiryPolicyPublicationController } from './expiry-policy-publication.controller';
import { OfferTermsPublicationController } from './offer-terms-publication.controller';
import { AdmissionsPublicationRecordsService } from './publication-records.service';

/**
 * Feature 04 FR-026: school policy set-up routes, apart from the publisher
 * module so a module that only asks for the publisher mounts no route. No
 * profile admits their catalogue entries, so a release-restricted runtime
 * refuses every one.
 */
@Module({
  imports: [
    PrismaModule,
    ApproverGrantsModule,
    AdmissionsPolicyPublicationModule,
  ],
  controllers: [
    EvidenceCriteriaPublicationController,
    OfferTermsPublicationController,
    ExpiryPolicyPublicationController,
    CapacityPublicationController,
  ],
  providers: [AdmissionsPublicationRecordsService],
})
export class AdmissionsPublicationHttpModule {}
