import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { UniversityExamsController } from './university-exams.controller';
import { UniversityExamVenuesController } from './university-exam-venues.controller';
import { UniversityExamPeriodLifecycleController } from './university-exam-period-lifecycle.controller';
import { UniversityExamDecisionsController } from './university-exam-decisions.controller';
import { UniversityExamVenueEvidenceController } from './university-exam-venue-evidence.controller';
import { UniversityExamsService } from './university-exams.service';
import { UniversityExamVenuesService } from './university-exam-venues.service';
import { UniversityExamPeriodLifecycleService } from './university-exam-period-lifecycle.service';
import { UniversityExamDecisionsService } from './university-exam-decisions.service';
import { UniversityExamVenueEvidenceService } from './university-exam-venue-evidence.service';
import { UniversityExamAttemptsService } from './university-exam-attempts.service';
import { UniversityExamComponentsController } from './university-exam-components.controller';
import { UniversityExamComponentsService } from './university-exam-components.service';
import { UniversityExamModesController } from './university-exam-modes.controller';
import { UniversityExamScheduleController } from './university-exam-schedule.controller';
import { UniversityExamSeatsController } from './university-exam-seats.controller';
import { UniversityExamSeatsService } from './university-exam-seats.service';
import { UniversityExamSeatPlansController } from './university-exam-seat-plans.controller';
import { UniversityExamSeatPlansService } from './university-exam-seat-plans.service';
import { UniversityExamInvigilatorLifecycleController } from './university-exam-invigilator-lifecycle.controller';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorReplaceService } from './university-exam-invigilator-replace.service';
import { UniversityExamInvigilatorPolicyService } from './university-exam-invigilator-policy.service';
import { UniversityExamInvigilatorAcknowledgmentService } from './university-exam-invigilator-acknowledgment.service';
import { UniversityExamAccommodationController } from './university-exam-accommodation.controller';
import { UniversityExamAccommodationService } from './university-exam-accommodation.service';
import { UniversityExamEligibilityController } from './university-exam-eligibility.controller';
import { UniversityExamEligibilityService } from './university-exam-eligibility.service';
import { UniversityExamEligibilityPolicyService } from './university-exam-eligibility-policy.service';
import { UniversityExamIntegrityController } from './university-exam-integrity.controller';
import { UniversityExamIntegrityService } from './university-exam-integrity.service';
import { UniversityExamCustodyService } from './university-exam-custody.service';
import { UniversityExamReportsService } from './university-exam-reports.service';
import { UniversityExamReportPolicyService } from './university-exam-report-policy.service';
import { UniversityExamReportsController } from './university-exam-reports.controller';
import { UniversityExamViewsService } from './university-exam-views.service';
import { UniversityExamViewsController } from './university-exam-views.controller';
import { UniversityExamClockController } from './university-exam-clock.controller';
import { UniversityExamClockService } from './university-exam-clock.service';
import { UniversityExamSlipsController } from './university-exam-slips.controller';
import { UniversityExamSlipsService } from './university-exam-slips.service';
import { UniversityExamArrangementsService } from './university-exam-arrangements.service';
import { UniversityExamScheduleService } from './university-exam-schedule.service';
import { UniversityExamScheduleVersionController } from './university-exam-schedule-version.controller';
import { UniversityExamScheduleVersionService } from './university-exam-schedule-version.service';
import { UniversityExamModeCustodyController } from './university-exam-mode-custody.controller';
import { UniversityExamModeCustodyService } from './university-exam-mode-custody.service';
import { UniversityExamModesService } from './university-exam-modes.service';
import { UniversityExamResultsController } from './university-exam-results.controller';
import { UniversityExamResultsPublicationController } from './university-exam-results-publication.controller';
import { UniversityExamResultsService } from './university-exam-results.service';
import { UniversityExamResultMarksService } from './university-exam-result-marks.service';
import { UniversityExamResultsPublishService } from './university-exam-results-publish.service';
import { UniversityExamResultDecisionsService } from './university-exam-result-decisions.service';
import { UniversityExamConflictsController } from './university-exam-conflicts.controller';
import { UniversityExamConflictsService } from './university-exam-conflicts.service';
import { UniversityExamSittingAttendanceController } from './university-exam-sitting-attendance.controller';
import { UniversityExamSittingAttendanceService } from './university-exam-sitting-attendance.service';
import { UniversityExamReportsSittingsService } from './university-exam-reports-sittings.service';
import { PrismaModule } from '../prisma/prisma.module';
import {
  DenyAllExamCapabilityGrants,
  ExamCapabilityGrants,
} from './university-exam-capability.guard';

const UNIVERSITY_EXAM_CONTROLLERS = [
    UniversityExamsController,
    UniversityExamVenuesController,
    UniversityExamPeriodLifecycleController,
    UniversityExamDecisionsController,
    UniversityExamVenueEvidenceController,
    UniversityExamComponentsController,
    UniversityExamModesController,
    UniversityExamScheduleController,
    UniversityExamScheduleVersionController,
    UniversityExamModeCustodyController,
    UniversityExamSeatsController,
    UniversityExamSeatPlansController,
    UniversityExamInvigilatorLifecycleController,
    UniversityExamSlipsController,
    UniversityExamClockController,
    UniversityExamAccommodationController,
    UniversityExamEligibilityController,
    UniversityExamIntegrityController,
    UniversityExamReportsController,
    UniversityExamViewsController,
    UniversityExamResultsController,
    UniversityExamResultsPublicationController,
    UniversityExamConflictsController,
    UniversityExamSittingAttendanceController,
];

/**
 * UniversityExamsModule — tertiary exam periods, registrations, timetable,
 * venues and invigilators (routes under /university/exams/*). Kept separate
 * from the dashboard-heavy UniversityModule to stay within file-size limits.
 */
@Module({
  imports: [PrismaModule],
  controllers: [...UNIVERSITY_EXAM_CONTROLLERS],
  providers: [
    { provide: ExamCapabilityGrants, useClass: DenyAllExamCapabilityGrants },
    UniversityExamSlipsService,
    UniversityExamArrangementsService,
    UniversityExamClockService,
    UniversityExamAccommodationService,
    UniversityExamEligibilityService,
    UniversityExamEligibilityPolicyService,
    UniversityExamIntegrityService,
    UniversityExamCustodyService,
    UniversityExamReportsService,
    UniversityExamReportPolicyService,
    UniversityExamViewsService,
    UniversityExamsService,
    UniversityExamVenuesService,
    UniversityExamPeriodLifecycleService,
    UniversityExamDecisionsService,
    UniversityExamVenueEvidenceService,
    UniversityExamAttemptsService,
    UniversityExamComponentsService,
    UniversityExamModesService,
    UniversityExamScheduleService,
    UniversityExamScheduleVersionService,
    UniversityExamModeCustodyService,
    UniversityExamSeatsService,
    UniversityExamSeatPlansService,
    UniversityExamInvigilatorLifecycleService,
    UniversityExamInvigilatorReplaceService,
    UniversityExamInvigilatorPolicyService,
    UniversityExamInvigilatorAcknowledgmentService,
    UniversityExamResultsService,
    UniversityExamResultMarksService,
    UniversityExamResultsPublishService,
    UniversityExamResultDecisionsService,
    UniversityExamConflictsService,
    UniversityExamSittingAttendanceService,
    UniversityExamReportsSittingsService,
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
})
export class UniversityExamsModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, every route and method, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(FamilyRouteAdmissionMiddleware).forRoutes(...UNIVERSITY_EXAM_CONTROLLERS);
  }
}
