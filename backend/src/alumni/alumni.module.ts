import { Module } from '@nestjs/common';
import { AlumniController } from './alumni.controller';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniContributionModelController } from './alumni-contribution-model.controller';
import { AlumniContributionIndexController } from './alumni-contribution-index.controller';
import { AlumniContributionCustodyController } from './alumni-contribution-custody.controller';
import { AlumniEventsController } from './alumni-events.controller';
import { AlumniEmploymentController } from './alumni-employment.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AlumniCollectionPagesController } from './alumni-collection-pages.controller';
import { AlumniCollectionPagesService } from './alumni-collection-pages.service';

import { AlumniOnboardingEventsContributionController } from './alumni-onboarding-events-contribution.controller';
import { ALUMNI_OEC_PROVIDERS } from './alumni-oec.providers';
import { AlumniServiceContributionsController } from './alumni-service-contributions.controller';
import { AlumniEventPublicationController } from './alumni-event-publication.controller';
import { AlumniEventCheckInController } from './alumni-event-checkin.controller';
import { AlumniEventMediaController } from './alumni-event-media.controller';
import { AlumniEventFeedbackController } from './alumni-event-feedback.controller';
import { AlumniEventThanksController } from './alumni-event-thanks.controller';
import { AlumniEligibilityAwardHook, ALUMNI_ONBOARDING_PORTS } from './alumni-eligibility-award.hook';
import { AlumniInvitationExpiryCronController, AlumniInvitationExpiryJob } from './alumni-invitation-expiry.job';
import { UNCONFIGURED_ONBOARDING_PORTS } from './alumni-onboarding-invitation.helper';

@Module({
  imports: [PrismaModule],
  controllers: [
    // Static-path controllers MUST register before AlumniController, whose
    // @Get(':id') otherwise shadows /alumni/events, /alumni/contributions/all,
    // etc. (the literal segment hits ParseUUIDPipe → 400 "uuid is expected").
    AlumniCollectionPagesController,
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
    AlumniContributionsController,
    AlumniContributionModelController,
    AlumniContributionIndexController,
    AlumniContributionCustodyController,
    AlumniEventsController,
    AlumniEmploymentController,
    AlumniController,
  ],
  providers: [
    ...ALUMNI_OEC_PROVIDERS,
    // FR-001 / FR-002: onboarding ports stay unconfigured (deny by default)
    // until BPA-ACADEMIC-PUBLICATION and the LB-08 purpose row exist.
    { provide: ALUMNI_ONBOARDING_PORTS, useValue: UNCONFIGURED_ONBOARDING_PORTS },
    AlumniEligibilityAwardHook,
    AlumniInvitationExpiryJob,
    AlumniService,
    AlumniStatsService,
    AlumniRecordsService,
    AlumniEventsService,
    AlumniCollectionPagesService,
  ],
  // The award-publication module injects AlumniEligibilityAwardHook (FR-001).
  exports: [AlumniService, AlumniEligibilityAwardHook],
})
export class AlumniModule {}
