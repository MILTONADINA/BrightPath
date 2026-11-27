import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AlumniOutcomesActivationGuard } from './alumni-outcomes-activation.guard';
import { AlumniMetricsController } from './alumni-metrics.controller';
import { AlumniMetricsService } from './alumni-metrics.service';
import { AlumniOutcomeReportsController } from './alumni-outcome-reports.controller';
import { AlumniEmploymentOutcomesService } from './alumni-employment-outcomes.service';
import { AlumniGeographyService } from './alumni-geography.service';
import { AlumniChaptersController } from './alumni-chapters.controller';
import { AlumniChaptersService } from './alumni-chapters.service';
import { AlumniRegulatorSubmissionsController } from './alumni-regulator-submissions.controller';
import { AlumniRegulatorSubmissionsService } from './alumni-regulator-submissions.service';
import { AlumniInternationalController } from './alumni-international.controller';
import { AlumniJourneysService } from './alumni-journeys.service';
import { AlumniWiresService } from './alumni-wires.service';
import {
  ALUMNI_OUTCOME_GRANT_READER,
  NoAlumniOutcomeGrantsReader,
} from './alumni-outcome-grants.port';

/**
 * Feature 49 (BPB-ALUMNI-OUTCOMES-INTERNATIONAL). Non-activating: every route
 * is behind AlumniOutcomesActivationGuard, which refuses while the row's
 * register cells are PENDING (FR-016). Must be imported BEFORE AlumniModule
 * so `/alumni/journeys` and `/alumni/chapters` are not shadowed by
 * `/alumni/:id`.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    AlumniMetricsController,
    AlumniOutcomeReportsController,
    AlumniRegulatorSubmissionsController,
    AlumniChaptersController,
    AlumniInternationalController,
  ],
  providers: [
    AlumniOutcomesActivationGuard,
    AlumniMetricsService,
    AlumniEmploymentOutcomesService,
    AlumniGeographyService,
    AlumniChaptersService,
    AlumniRegulatorSubmissionsService,
    AlumniJourneysService,
    AlumniWiresService,
    {
      provide: ALUMNI_OUTCOME_GRANT_READER,
      useClass: NoAlumniOutcomeGrantsReader,
    },
  ],
})
export class AlumniOutcomesModule {}
