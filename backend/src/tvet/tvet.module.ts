import { Module } from '@nestjs/common';
import { TvetController } from './tvet.controller';
import { TvetAssessmentsController } from './tvet-assessments.controller';
import { TvetAttachmentsController } from './tvet-attachments.controller';
import { TvetAttachmentTransitionsController } from './tvet-attachment-transitions.controller';
import { TvetLogbookController } from './tvet-logbook.controller';
import { TvetLogbookEntriesController } from './tvet-logbook-entries.controller';
import { TvetIndustryController } from './tvet-industry.controller';
import { TvetIndustryReportingController } from './tvet-industry-reporting.controller';
import { TvetUnitInstructorController } from './tvet-unit-instructor.controller';
import { TvetEquipmentController } from './tvet-equipment.controller';
import { TvetService } from './tvet.service';
import { TvetEquipmentService } from './tvet-equipment.service';
import { TvetUnitInstructorService } from './tvet-unit-instructor.service';
import { TvetLogbookService } from './tvet-logbook.service';
import { TvetLogbookEntriesService } from './tvet-logbook-entries.service';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAssessmentsService } from './tvet-assessments.service';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetTradesService } from './tvet-trades.service';
import { TvetStatsService } from './tvet-stats.service';
import { PrismaModule } from '../prisma/prisma.module';
import { TvetStatsController } from './tvet-stats.controller';
import { TvetCompetencyUnitsController } from './tvet-competency-units.controller';
import { TvetCompetencyAttemptsController } from './tvet-competency-attempts.controller';
import { TvetCompetencyAwardsController } from './tvet-competency-awards.controller';
import { TvetCompetencyUnitsService } from './competency/tvet-competency-units.service';
import { TvetCompetencyAttemptsService } from './competency/tvet-competency-attempts.service';
import { TvetCompetencyProgressService } from './competency/tvet-competency-progress.service';
import { TvetCompetencyAwardsService } from './competency/tvet-competency-awards.service';
import { TvetCompetencyOutcomesService } from './competency/tvet-competency-outcomes.service';
import { TvetCompetencyAccommodationsService } from './competency/tvet-competency-accommodations.service';
import { TvetCompetencyProgrammeReferencesService } from './competency/tvet-competency-programme-references.service';
import { TvetCompetencyProgrammesController } from './tvet-competency-programmes.controller';

@Module({
  imports: [PrismaModule],
  controllers: [
    TvetController,
    TvetAssessmentsController,
    TvetStatsController,
    TvetAttachmentsController,
    TvetAttachmentTransitionsController,
    TvetLogbookController,
    TvetLogbookEntriesController,
    TvetIndustryController,
    TvetIndustryReportingController,
    TvetUnitInstructorController,
    TvetEquipmentController,
    TvetCompetencyUnitsController,
    TvetCompetencyAttemptsController,
    TvetCompetencyAwardsController,
    TvetCompetencyProgrammesController,
  ],
  providers: [
    TvetService,
    TvetLogbookService,
    TvetLogbookEntriesService,
    TvetCompetencyService,
    TvetAssessmentsService,
    TvetAttachmentsService,
    TvetIndustryFacade,
    TvetIndustryService,
    TvetTradesService,
    TvetStatsService,
    TvetUnitInstructorService,
    TvetEquipmentService,
    TvetCompetencyUnitsService,
    TvetCompetencyAttemptsService,
    TvetCompetencyProgressService,
    TvetCompetencyAwardsService,
    TvetCompetencyOutcomesService,
    TvetCompetencyAccommodationsService,
    TvetCompetencyProgrammeReferencesService,
  ],
  exports: [TvetService],
})
export class TvetModule {}
