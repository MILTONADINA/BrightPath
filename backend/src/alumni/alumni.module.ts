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
    AlumniService,
    AlumniStatsService,
    AlumniRecordsService,
    AlumniEventsService,
    AlumniCollectionPagesService,
  ],
  exports: [AlumniService],
})
export class AlumniModule {}
