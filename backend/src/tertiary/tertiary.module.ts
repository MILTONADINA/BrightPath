import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TertiaryAdmissionController } from './tertiary-admission.controller';
import { TertiaryAdmissionReadController } from './tertiary-admission-read.controller';
import { TertiaryAdmissionReadService } from './tertiary-admission-read.service';
import { TertiaryGraduationReadController } from './tertiary-graduation-read.controller';
import { TertiaryGraduationReadService } from './tertiary-graduation-read.service';
import { TertiaryProgressionReadController } from './tertiary-progression-read.controller';
import { TertiaryProgressionReadService } from './tertiary-progression-read.service';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { ProgrammeEnrolmentReadController } from './programme-enrolment-read.controller';
import { TertiaryEnrolmentController } from './tertiary-enrolment.controller';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import { TertiaryWaitlistController } from './tertiary-waitlist.controller';
import { TertiaryWaitlistReleaseService } from './tertiary-waitlist-release.service';
import { TertiaryWaitlistResponseService } from './tertiary-waitlist-response.service';
import { TertiaryWaitlistService } from './tertiary-waitlist.service';
import { TertiaryAwardController } from './tertiary-award.controller';
import { TertiaryAwardClassificationService } from './tertiary-award-classification.service';
import { TertiaryAwardService } from './tertiary-award.service';
import { TertiaryClearanceService } from './tertiary-clearance.service';
import { TertiaryDeferralController } from './tertiary-deferral.controller';
import { TertiaryDeferralReadService } from './tertiary-deferral-read.service';
import { TertiaryDeferralService } from './tertiary-deferral.service';
import { TertiaryProgressionController } from './tertiary-progression.controller';
import { TertiaryProgressionService } from './tertiary-progression.service';
import { TertiaryReinstatementService } from './tertiary-reinstatement.service';
import { TertiaryCeremonyAttendanceService } from './tertiary-ceremony-attendance.service';
import { TertiaryCeremonyController } from './tertiary-ceremony.controller';
import { TertiaryCeremonyCancellationService } from './tertiary-ceremony-cancellation.service';
import { TertiaryCeremonyRegistrationService } from './tertiary-ceremony-registration.service';
import { TertiaryCeremonyService } from './tertiary-ceremony.service';
import { TertiaryCertificateController } from './tertiary-certificate.controller';
import { TertiaryCertificateRevocationService } from './tertiary-certificate-revocation.service';
import { TertiaryCertificateService } from './tertiary-certificate.service';
import { TertiaryCertificateVerificationController } from './tertiary-certificate-verification.controller';
import { TertiaryCertificateVerificationService } from './tertiary-certificate-verification.service';
import { TertiaryInvitationCloseService } from './tertiary-invitation-close.service';
import { TertiaryInvitationController } from './tertiary-invitation.controller';
import { TertiaryInvitationDispatchService } from './tertiary-invitation-dispatch.service';
import { TertiaryInvitationService } from './tertiary-invitation.service';
import {
  TERTIARY_INVITATION_DISPATCHER,
  TERTIARY_ISSUER_SIGNER,
  UnconfiguredInvitationDispatcher,
  UnconfiguredIssuerSigner,
} from './tertiary-ports';
import { TertiaryEquivalencyController } from './tertiary-equivalency.controller';
import { TertiaryEquivalencyService } from './tertiary-equivalency.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import { TertiaryPolicyController } from './tertiary-policy.controller';
import { TertiaryPolicyService } from './tertiary-policy.service';
import { TertiaryProgrammeController } from './tertiary-programme.controller';
import { TertiaryProgrammeService } from './tertiary-programme.service';
import { TertiaryDraftController } from './tertiary-draft.controller';
import { TertiaryDraftService } from './tertiary-draft.service';
import { TertiaryAdmissionListsController } from './tertiary-admission-lists.controller';
import { TertiaryAdmissionListsService } from './tertiary-admission-lists.service';

/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION (feature 84). Not admitted by any release
 * profile: every route stays behind ReleaseAdmissionGuard until a tertiary
 * profile enables the exact operation (LB-04).
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    TertiaryDraftController,
    TertiaryAdmissionListsController,
    TertiaryPolicyController,
    TertiaryProgrammeController,
    TertiaryAdmissionController,
    TertiaryEquivalencyController,
    TertiaryEnrolmentController,
    ProgrammeEnrolmentReadController,
    TertiaryWaitlistController,
    TertiaryProgressionController,
    TertiaryDeferralController,
    TertiaryAwardController,
    TertiaryCeremonyController,
    TertiaryCertificateController,
    TertiaryCertificateVerificationController,
    TertiaryInvitationController,
    // Staff read operations behind the portal screens (spec: Screen Requirements).
    TertiaryAdmissionReadController,
    TertiaryProgressionReadController,
    TertiaryGraduationReadController,
  ],
  providers: [
    TertiaryDraftService,
    TertiaryAdmissionListsService,
    TertiaryPolicyService,
    TertiaryProgrammeService,
    TertiaryAdmissionService,
    TertiaryAdmissionDecisionService,
    TertiaryOfferResponseService,
    TertiaryEquivalencyService,
    TertiaryWaitlistService,
    TertiaryWaitlistReleaseService,
    TertiaryWaitlistResponseService,
    TertiaryEnrolmentService,
    TertiaryIdentifierService,
    TertiaryProgressionService,
    TertiaryClearanceService,
    TertiaryDeferralService,
    TertiaryReinstatementService,
    TertiaryDeferralReadService,
    TertiaryAwardService,
    TertiaryAwardClassificationService,
    TertiaryCeremonyService,
    TertiaryCeremonyRegistrationService,
    TertiaryCeremonyCancellationService,
    TertiaryCeremonyAttendanceService,
    TertiaryCertificateService,
    TertiaryCertificateRevocationService,
    TertiaryCertificateVerificationService,
    TertiaryInvitationService,
    TertiaryInvitationCloseService,
    TertiaryInvitationDispatchService,
    TertiaryAdmissionReadService,
    TertiaryProgressionReadService,
    TertiaryGraduationReadService,
    // No live issuer or notification provider: both refuse until an approved adapter is bound.
    { provide: TERTIARY_ISSUER_SIGNER, useClass: UnconfiguredIssuerSigner },
    {
      provide: TERTIARY_INVITATION_DISPATCHER,
      useClass: UnconfiguredInvitationDispatcher,
    },
  ],
})
export class TertiaryModule {}
