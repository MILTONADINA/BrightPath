import { Module } from '@nestjs/common';
import { AlumniController } from './alumni.controller';
import { AlumniJobsCommunityController } from './alumni-jobs-community.controller';
import { AlumniJobModerationController } from './alumni-job-moderation.controller';
import { AlumniCommunicationsController } from './alumni-communications.controller';
import { AlumniCommunityController } from './alumni-community.controller';
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
} from './alumni-jobs-community.ports';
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
import { AlumniDispatchWorker } from './alumni-dispatch-worker.helper';

@Module({
  imports: [PrismaModule],
  controllers: [
    // Static-path controllers MUST register before AlumniController, whose
    // @Get(':id') otherwise shadows /alumni/events, /alumni/contributions/all,
    // etc. (the literal segment hits ParseUUIDPipe → 400 "uuid is expected").
    AlumniCollectionPagesController,
    // Feature 47: static /alumni/jobs, /alumni/community* paths before ':id'.
    // The moderation reads (static 'moderation-queue') precede the jobs
    // controller so its ':id' routes never capture that segment.
    AlumniJobModerationController,
    AlumniJobsCommunityController,
    AlumniCommunicationsController,
    AlumniCommunityController,
    AlumniContributionsController,
    AlumniContributionModelController,
    AlumniContributionIndexController,
    AlumniContributionCustodyController,
    AlumniEventsController,
    AlumniEmploymentController,
    AlumniController,
  ],
  providers: [
    AlumniService,
    AlumniStatsService,
    AlumniRecordsService,
    AlumniEventsService,
    AlumniCollectionPagesService,
    // Feature 47 durable dispatch (no route). Registered for a non-HTTP runner;
    // nothing starts it yet, so it is disabled until one is approved.
    AlumniDispatchWorker,
    // Deny-by-default adapters until the owning features bind real sources.
    {
      provide: ALUMNI_JOBS_COMMUNITY_PORTS,
      useValue: UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
    },
  ],
  exports: [AlumniService, AlumniDispatchWorker],
})
export class AlumniModule {}
