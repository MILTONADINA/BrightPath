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
import { AlumniSelfConsentController } from './alumni-self-consent.controller';
import { AlumniSelfProfileController } from './alumni-self-profile.controller';
import { AlumniStaffConsentController } from './alumni-staff-consent.controller';
import { AlumniSelfConsentService } from './alumni-self-consent.service';
import { AlumniStaffConsentService } from './alumni-staff-consent.service';
import { EncryptionService } from '../common/encryption.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    // Static-path controllers MUST register before AlumniController, whose
    // @Get(':id') otherwise shadows /alumni/events, /alumni/contributions/all,
    // etc. (the literal segment hits ParseUUIDPipe → 400 "uuid is expected").
    AlumniCollectionPagesController,
    // BPB-ALUMNI-PROFILE-CONSENT: static /alumni/me/* routes.
    AlumniSelfConsentController,
    AlumniSelfProfileController,
    AlumniContributionsController,
    AlumniContributionModelController,
    AlumniContributionIndexController,
    AlumniContributionCustodyController,
    AlumniEventsController,
    AlumniEmploymentController,
    // BPB-ALUMNI-PROFILE-CONSENT staff sub-routes of /alumni/:id.
    AlumniStaffConsentController,
    AlumniController,
  ],
  providers: [
    AlumniService,
    AlumniStatsService,
    AlumniRecordsService,
    AlumniEventsService,
    AlumniCollectionPagesService,
    AlumniSelfConsentService,
    AlumniStaffConsentService,
    EncryptionService,
  ],
  exports: [AlumniService],
})
export class AlumniModule {}
