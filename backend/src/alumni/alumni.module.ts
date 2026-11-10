import { Module } from '@nestjs/common';
import { AlumniController } from './alumni.controller';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniContributionModelController } from './alumni-contribution-model.controller';
import { AlumniContributionIndexController } from './alumni-contribution-index.controller';
import { AlumniContributionCustodyController } from './alumni-contribution-custody.controller';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { AlumniEventSetupController } from './alumni-event-setup.controller';
import { AlumniEventReservationsController } from './alumni-event-reservations.controller';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { AlumniEventModelService } from './alumni-event-model.service';
import {
  ALUMNI_EVENT_GRANT_SOURCE,
  AlumniEventCapabilityGuard,
  DenyAllAlumniEventGrantSource,
} from './alumni-event-capability.guard';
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
    // Feature 46: the versioned event model owns /alumni/events* and the
    // reservation, check-in and projection routes. The legacy events
    // controller (overwriting registration, attend-by-registration shortcut,
    // hard delete) is removed (FR-008, FR-009).
    AlumniEventModelController,
    AlumniEventSetupController,
    AlumniEventReservationsController,
    AlumniEventOperationsController,
    AlumniEmploymentController,
    AlumniController,
  ],
  providers: [
    AlumniService,
    AlumniStatsService,
    AlumniRecordsService,
    AlumniEventsService,
    AlumniCollectionPagesService,
    AlumniEventModelService,
    AlumniEventCapabilityGuard,
    // Deny by default until a grant source exists (OWNER-GRANT-001).
    {
      provide: ALUMNI_EVENT_GRANT_SOURCE,
      useClass: DenyAllAlumniEventGrantSource,
    },
    // No venue, consent, finance or legal-matrix adapter is wired: refuse.
    { provide: ALUMNI_EVENT_PORTS, useValue: UNCONFIGURED_ALUMNI_EVENT_PORTS },
  ],
  exports: [AlumniService],
})
export class AlumniModule {}
