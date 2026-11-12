import { Module } from '@nestjs/common';
import { AlumniController } from './alumni.controller';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniContributionModelController } from './alumni-contribution-model.controller';
import { AlumniContributionIndexController } from './alumni-contribution-index.controller';
import { AlumniContributionCustodyController } from './alumni-contribution-custody.controller';
import { AlumniContributionReadController } from './alumni-contribution-read.controller';
import { AlumniEventsController } from './alumni-events.controller';
import { AlumniEmploymentController } from './alumni-employment.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AlumniCollectionPagesController } from './alumni-collection-pages.controller';
import { AlumniCollectionPagesService } from './alumni-collection-pages.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    // Static-path controllers MUST register before AlumniController, whose
    // @Get(':id') otherwise shadows /alumni/events, /alumni/contributions/all,
    // etc. (the literal segment hits ParseUUIDPipe → 400 "uuid is expected").
    AlumniCollectionPagesController,
    AlumniContributionsController,
    AlumniContributionModelController,
    AlumniContributionIndexController,
    AlumniContributionCustodyController,
    // After AlumniContributionsController: its static /alumni/contributions/all
    // must match before the `:id` read route (US-44.1, FR-007).
    AlumniContributionReadController,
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
  ],
  exports: [AlumniService],
})
export class AlumniModule {}
