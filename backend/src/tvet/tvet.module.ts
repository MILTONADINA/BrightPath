import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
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

const TVET_CONTROLLERS = [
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
];

@Module({
  imports: [PrismaModule],
  controllers: TVET_CONTROLLERS,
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
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
  exports: [TvetService],
})
export class TvetModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, every route and method, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(FamilyRouteAdmissionMiddleware).forRoutes(...TVET_CONTROLLERS);
  }
}
