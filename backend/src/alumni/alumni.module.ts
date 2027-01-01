import { Module } from '@nestjs/common';
import { AlumniController } from './alumni.controller';
import { AlumniJobsCommunityController } from './alumni-jobs-community.controller';
import { AlumniJobModerationController } from './alumni-job-moderation.controller';
import { AlumniCommunicationsController } from './alumni-communications.controller';
import { AlumniCommunityController } from './alumni-community.controller';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniContributionModelController } from './alumni-contribution-model.controller';
import { AlumniContributionLinkableController } from './alumni-contribution-linkable.controller';
import { AlumniContributionFinanceLinkController } from './alumni-contribution-finance-link.controller';
import { AlumniContributionOfferAliasController } from './alumni-contribution-offer-alias.controller';
import { AlumniContributionIndexController } from './alumni-contribution-index.controller';
import { AlumniContributionCustodyController } from './alumni-contribution-custody.controller';
import { AlumniContributionReadController } from './alumni-contribution-read.controller';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { AlumniEventSetupController } from './alumni-event-setup.controller';
import { AlumniEventReservationsController } from './alumni-event-reservations.controller';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { AlumniEventModelService } from './alumni-event-model.service';
import { AlumniEventCapabilityGuard } from './alumni-event-capability.guard';
import {
  ALUMNI_DM_GRANT_PROVIDER,
  ALUMNI_EVENT_GRANT_PROVIDER,
  ALUMNI_JOBS_GRANT_PROVIDER,
} from './alumni-grant-source.providers';
import {
  ALUMNI_EVENT_PORTS,
  UNCONFIGURED_ALUMNI_EVENT_PORTS,
} from './alumni-event-model.helper';
import { AlumniEmploymentController } from './alumni-employment.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AlumniCollectionPagesController } from './alumni-collection-pages.controller';
import { AlumniCollectionPagesService } from './alumni-collection-pages.service';
import { AlumniDirectoryMentorshipController } from './alumni-directory-mentorship.controller';
import { AlumniDirectoryService } from './alumni-directory.service';
import { AlumniWithdrawalBoundaryService } from './alumni-withdrawal-boundary.service';
import { AlumniDmScopeService } from './alumni-dm-scope.service';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import {
  ALUMNI_DM_ENABLED_OPERATIONS,
  DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
} from './alumni-dm-operations';
import { AlumniMentorshipController } from './alumni-mentorship.controller';
import { AlumniSuccessStoriesController } from './alumni-success-stories.controller';
import { AlumniSuccessStoriesService } from './alumni-success-stories.service';
import { AlumniMentorshipMeasuresController } from './alumni-mentorship-measures.controller';
import { AlumniMentorshipMeasuresService } from './alumni-mentorship-measures.service';
import { AlumniMentorshipRelationshipController } from './alumni-mentorship-relationship.controller';
import { AlumniMentorshipMatchService } from './alumni-mentorship-match.service';
import { AlumniMentorshipReviewService } from './alumni-mentorship-review.service';
import { AlumniMentorshipRelationshipService } from './alumni-mentorship-relationship.service';
import {
  ALUMNI_MENTORSHIP_IDENTITY,
  UnboundAlumniMentorshipIdentity,
} from './alumni-mentorship-identity.port';
import {
  ALUMNI_FIELD_GRANTS,
  NoGrantsAlumniFieldGrantReader,
} from './alumni-field-grants.port';
import { AlumniDispatchWorker } from './alumni-dispatch-worker.helper';

import { AlumniOnboardingEventsContributionController } from './alumni-onboarding-events-contribution.controller';
import { ALUMNI_OEC_PROVIDERS } from './alumni-oec.providers';
import { AlumniServiceContributionsController } from './alumni-service-contributions.controller';
import { AlumniEventPublicationController } from './alumni-event-publication.controller';
import { AlumniEventCheckInController } from './alumni-event-checkin.controller';
import { AlumniEventMediaController } from './alumni-event-media.controller';
import { AlumniEventFeedbackController } from './alumni-event-feedback.controller';
import { AlumniEventThanksController } from './alumni-event-thanks.controller';
import {
  AlumniEligibilityAwardHook,
  ALUMNI_ONBOARDING_PORTS,
} from './alumni-eligibility-award.hook';
import {
  AlumniInvitationExpiryCronController,
  AlumniInvitationExpiryJob,
} from './alumni-invitation-expiry.job';
import { UNCONFIGURED_ONBOARDING_PORTS } from './alumni-onboarding-invitation.helper';
import { AlumniSelfConsentController } from './alumni-self-consent.controller';
import { AlumniSelfProfileController } from './alumni-self-profile.controller';
import { AlumniStaffConsentController } from './alumni-staff-consent.controller';
import { AlumniSelfConsentService } from './alumni-self-consent.service';
import { AlumniSelfVisibilityController } from './alumni-self-visibility.controller';
import { AlumniSelfVisibilityService } from './alumni-self-visibility.service';
import { AlumniStaffConsentService } from './alumni-staff-consent.service';
import { EncryptionService } from '../common/encryption.service';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { AlumniCostApprovalController } from './governed-policies/cost-approval.controller';
import { AlumniDirectoryDisclosurePolicyController } from './governed-policies/directory-disclosure-policy.controller';
import { alumniPolicyPorts } from './governed-policies/governed-policy-approver.binding';
import {
  ALUMNI_POLICY_AUDIT,
  canonicalPolicyAudit,
} from './governed-policies/governed-policy-audit';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALUMNI_DISPATCH_POLICY_PORTS,
  ALUMNI_POLICY_PORTS,
  REFUSED_ALUMNI_POLICY_PORTS,
} from './governed-policies/governed-policy.ports';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    // Static-path controllers MUST register before AlumniController, whose
    // @Get(':id') otherwise shadows /alumni/events, /alumni/contributions/all,
    // etc. (the literal segment hits ParseUUIDPipe → 400 "uuid is expected").
    AlumniCollectionPagesController,
    AlumniDirectoryMentorshipController,
    AlumniSuccessStoriesController,
    // Feature 47: static /alumni/jobs, /alumni/community* paths before ':id'.
    // The moderation reads (static 'moderation-queue') precede the jobs
    // controller so its ':id' routes never capture that segment.
    AlumniJobModerationController,
    AlumniJobsCommunityController,
    AlumniCommunicationsController,
    AlumniCommunityController,
    // Feature 48 static routes (invitations, me/...) before AlumniController's :id.
    AlumniOnboardingEventsContributionController,
    AlumniServiceContributionsController,
    // Feature 48 event operations (FR-008..FR-014). Each is flag-gated by
    // `alumni.eventops.enabled` and answers RELEASE.OPERATION.DISABLED until
    // admitted; all sit before AlumniController's :id.
    AlumniEventPublicationController,
    AlumniEventCheckInController,
    AlumniEventMediaController,
    AlumniEventFeedbackController,
    AlumniEventThanksController,
    // FR-002 invitation expiry job route (internal/cron); flag-gated, disabled.
    AlumniInvitationExpiryCronController,
    // BPB-ALUMNI-PROFILE-CONSENT: static /alumni/me/* routes.
    AlumniSelfConsentController,
    AlumniSelfProfileController,
    AlumniSelfVisibilityController,
    AlumniContributionsController,
    AlumniContributionModelController,
    AlumniContributionFinanceLinkController,
    AlumniContributionLinkableController,
    AlumniContributionOfferAliasController,
    AlumniContributionIndexController,
    AlumniContributionCustodyController,
    // After AlumniContributionsController: its static /alumni/contributions/all
    // must match before the `:id` read route (US-44.1, FR-007).
    AlumniContributionReadController,
    // Feature 46: the versioned event model owns /alumni/events* and the
    // reservation, check-in and projection routes. The legacy events
    // controller (overwriting registration, attend-by-registration shortcut,
    // hard delete) is removed (FR-008, FR-009).
    AlumniEventModelController,
    AlumniEventSetupController,
    AlumniEventReservationsController,
    AlumniEventOperationsController,
    AlumniEmploymentController,
    AlumniMentorshipController,
    AlumniMentorshipRelationshipController,
    AlumniMentorshipMeasuresController,
    // BPB-ALUMNI-PROFILE-CONSENT staff sub-routes of /alumni/:id.
    AlumniStaffConsentController,
    // J174 / J176 governed policies: static paths before AlumniController's :id.
    AlumniDirectoryDisclosurePolicyController,
    AlumniCostApprovalController,
    AlumniController,
  ],
  providers: [
    ...ALUMNI_OEC_PROVIDERS,
    // FR-001 / FR-002: onboarding ports stay unconfigured (deny by default)
    // until BPA-ACADEMIC-PUBLICATION and the LB-08 purpose row exist.
    {
      provide: ALUMNI_ONBOARDING_PORTS,
      useValue: UNCONFIGURED_ONBOARDING_PORTS,
    },
    AlumniEligibilityAwardHook,
    AlumniInvitationExpiryJob,
    AlumniService,
    AlumniStatsService,
    AlumniRecordsService,
    AlumniEventsService,
    AlumniCollectionPagesService,
    // Feature 45: no admitted operation; grants come from the stored source.
    AlumniDirectoryService,
    AlumniWithdrawalBoundaryService,
    AlumniDmScopeService,
    AlumniDmOperationGuard,
    AlumniMentorshipMatchService,
    AlumniMentorshipReviewService,
    AlumniMentorshipRelationshipService,
    AlumniMentorshipMeasuresService,
    AlumniSuccessStoriesService,
    {
      provide: ALUMNI_MENTORSHIP_IDENTITY,
      useClass: UnboundAlumniMentorshipIdentity,
    },
    {
      provide: ALUMNI_DM_ENABLED_OPERATIONS,
      useValue: DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
    },
    ALUMNI_DM_GRANT_PROVIDER,
    { provide: ALUMNI_FIELD_GRANTS, useClass: NoGrantsAlumniFieldGrantReader },
    AlumniEventModelService,
    AlumniEventCapabilityGuard,
    ALUMNI_EVENT_GRANT_PROVIDER,
    // No venue, consent, finance or legal-matrix adapter is wired: refuse.
    { provide: ALUMNI_EVENT_PORTS, useValue: UNCONFIGURED_ALUMNI_EVENT_PORTS },
    // Feature 47 durable dispatch (no route). Registered for a non-HTTP runner;
    // nothing starts it yet, so it is disabled until one is approved.
    AlumniDispatchWorker,
    // Deny-by-default adapters until the owning features bind real sources.
    ALUMNI_JOBS_GRANT_PROVIDER,
    AlumniSelfConsentService,
    AlumniSelfVisibilityService,
    AlumniStaffConsentService,
    EncryptionService,
    // Feature 47 FR-007: the approver question goes to the school-named grant.
    {
      provide: ALUMNI_POLICY_PORTS,
      inject: [NamedApproverService, PrismaService],
      useFactory: (named: NamedApproverService, prisma: PrismaService) =>
        alumniPolicyPorts(named, prisma),
    },
    {
      provide: ALUMNI_POLICY_AUDIT,
      inject: [PrismaService],
      useFactory: canonicalPolicyAudit,
    },
    {
      provide: ALUMNI_DISPATCH_POLICY_PORTS,
      useValue: REFUSED_ALUMNI_POLICY_PORTS,
    },
  ],
  // The award-publication module injects AlumniEligibilityAwardHook (FR-001).
  exports: [
    AlumniService,
    AlumniWithdrawalBoundaryService,
    AlumniDispatchWorker,
    AlumniEligibilityAwardHook,
  ],
})
export class AlumniModule {}
