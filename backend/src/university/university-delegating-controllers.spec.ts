import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { universityTestRequest } from './university-test-context.spec-helper';
import { UniversityAppointmentsController } from './university-appointments.controller';
import { UniversityDepartmentVersionsController } from './university-department-versions.controller';
import { UniversityExamAccommodationController } from './university-exam-accommodation.controller';
import { UniversityExamClockController } from './university-exam-clock.controller';
import { UniversityExamComponentsController } from './university-exam-components.controller';
import { UniversityExamConflictsController } from './university-exam-conflicts.controller';
import { UniversityExamDecisionsController } from './university-exam-decisions.controller';
import { UniversityExamEligibilityController } from './university-exam-eligibility.controller';
import { UniversityExamIntegrityController } from './university-exam-integrity.controller';
import { UniversityExamInvigilatorLifecycleController } from './university-exam-invigilator-lifecycle.controller';
import { UniversityExamModeCustodyController } from './university-exam-mode-custody.controller';
import { UniversityExamModesController } from './university-exam-modes.controller';
import { UniversityExamPeriodLifecycleController } from './university-exam-period-lifecycle.controller';
import { UniversityExamReportsController } from './university-exam-reports.controller';
import { UniversityExamResultsPublicationController } from './university-exam-results-publication.controller';
import { UniversityExamResultsController } from './university-exam-results.controller';
import { UniversityExamScheduleVersionController } from './university-exam-schedule-version.controller';
import { UniversityExamScheduleController } from './university-exam-schedule.controller';
import { UniversityExamSeatPlansController } from './university-exam-seat-plans.controller';
import { UniversityExamSeatsController } from './university-exam-seats.controller';
import { UniversityExamSittingAttendanceController } from './university-exam-sitting-attendance.controller';
import { UniversityExamSlipsController } from './university-exam-slips.controller';
import { UniversityExamVenueEvidenceController } from './university-exam-venue-evidence.controller';
import { UniversityExamViewsController } from './university-exam-views.controller';
import { UniversityFacultyVersionsController } from './university-faculty-versions.controller';
import { UniversityResearchAccessController } from './university-research-access.controller';
import { UniversityResearchAuthorityController } from './university-research-authority.controller';
import { UniversityResearchCalendarController } from './university-research-calendar.controller';
import { UniversityResearchCapstoneController } from './university-research-capstone.controller';
import { UniversityResearchCorrectionController } from './university-research-correction.controller';
import { UniversityResearchDefenceController } from './university-research-defence.controller';
import { UniversityResearchDraftsController } from './university-research-drafts.controller';
import { UniversityResearchEthicsController } from './university-research-ethics.controller';
import { UniversityResearchExaminerController } from './university-research-examiner.controller';
import { UniversityResearchGrantsController } from './university-research-grants.controller';
import { UniversityResearchProgressController } from './university-research-progress.controller';
import { UniversityResearchProposalVersionController } from './university-research-proposal-version.controller';
import { UniversityResearchPublicationController } from './university-research-publication.controller';
import { UniversityResearchReminderController } from './university-research-reminders.controller';
import { UniversityResearchResultController } from './university-research-result.controller';
import { UniversityResearchReviewCorrectionController } from './university-research-review-correction.controller';
import { UniversityResearchReviewReceiptController } from './university-research-review-receipt.controller';
import { UniversityResearchReviewController } from './university-research-review.controller';
import { UniversityResearchSubmissionController } from './university-research-submission.controller';
import { UniversityResearchSupervisionReadController } from './university-research-supervision-read.controller';
import { UniversityResearchSupervisorController } from './university-research-supervisor.controller';

/**
 * Every handler of these thin controllers must (a) derive the immutable
 * authorization context from the guarded request and hand it to its service
 * with the caller's tenant, (b) return the service result untouched, and
 * (c) fail closed before any service call when the guard context is absent.
 */
type Ctor = new (...deps: unknown[]) => object;
const CONTROLLERS: Ctor[] = [
  UniversityAppointmentsController,
  UniversityDepartmentVersionsController,
  UniversityExamAccommodationController,
  UniversityExamClockController,
  UniversityExamComponentsController,
  UniversityExamConflictsController,
  UniversityExamDecisionsController,
  UniversityExamEligibilityController,
  UniversityExamIntegrityController,
  UniversityExamInvigilatorLifecycleController,
  UniversityExamModeCustodyController,
  UniversityExamModesController,
  UniversityExamPeriodLifecycleController,
  UniversityExamReportsController,
  UniversityExamResultsPublicationController,
  UniversityExamResultsController,
  UniversityExamScheduleVersionController,
  UniversityExamScheduleController,
  UniversityExamSeatPlansController,
  UniversityExamSeatsController,
  UniversityExamSittingAttendanceController,
  UniversityExamSlipsController,
  UniversityExamVenueEvidenceController,
  UniversityExamViewsController,
  UniversityFacultyVersionsController,
  UniversityResearchAccessController,
  UniversityResearchAuthorityController,
  UniversityResearchCalendarController,
  UniversityResearchCapstoneController,
  UniversityResearchCorrectionController,
  UniversityResearchDefenceController,
  UniversityResearchDraftsController,
  UniversityResearchEthicsController,
  UniversityResearchExaminerController,
  UniversityResearchGrantsController,
  UniversityResearchProgressController,
  UniversityResearchProposalVersionController,
  UniversityResearchPublicationController,
  UniversityResearchReminderController,
  UniversityResearchResultController,
  UniversityResearchReviewCorrectionController,
  UniversityResearchReviewReceiptController,
  UniversityResearchReviewController,
  UniversityResearchSubmissionController,
  UniversityResearchSupervisionReadController,
  UniversityResearchSupervisorController,
] as unknown as Ctor[];

function recordingService(calls: unknown[][], result: unknown) {
  return new Proxy(
    {},
    {
      get: (_t, prop) =>
        typeof prop === 'string' && prop !== 'then'
          ? (...args: unknown[]) => {
              calls.push(args);
              return result;
            }
          : undefined,
    },
  );
}

const KEY = 'idem-key-university-test';

/** Handlers that demand an Idempotency-Key take it as the second argument. */
function needsKey(fn: (...a: unknown[]) => unknown): boolean {
  return fn.toString().includes('requireTertiaryIdempotencyKey');
}

function argsFor(
  fn: (...a: unknown[]) => unknown,
  req: unknown,
  key: unknown,
): unknown[] {
  const args: unknown[] = Array.from(
    { length: Math.max(fn.length, 1) },
    () => req,
  );
  if (needsKey(fn)) args[1] = key;
  return args;
}

function handlers(ctor: Ctor): string[] {
  return Object.getOwnPropertyNames(ctor.prototype).filter(
    (n) => n !== 'constructor',
  );
}

describe.each(CONTROLLERS.map((c) => [c.name, c] as const))(
  '%s delegation',
  (_name, ctor) => {
    it.each(handlers(ctor))(
      '%s passes the tenant authorization context and returns the service result',
      (method) => {
        const calls: unknown[][] = [];
        const result = { sentinel: method };
        const deps = Array.from({ length: Math.max(ctor.length, 3) }, () =>
          recordingService(calls, result),
        );
        const controller = new ctor(...deps) as Record<
          string,
          (...a: unknown[]) => unknown
        >;
        const req = universityTestRequest('tenant-9', 'user-9');
        const args = argsFor(controller[method], req, KEY);
        expect(controller[method](...args)).toBe(result);
        expect(calls).toHaveLength(1);
        expect(calls[0]).toContainEqual(
          expect.objectContaining({ tenantId: 'tenant-9', userId: 'user-9' }),
        );
      },
    );

    it.each(handlers(ctor))(
      '%s fails closed without a guard context',
      (method) => {
        const calls: unknown[][] = [];
        const deps = Array.from({ length: Math.max(ctor.length, 3) }, () =>
          recordingService(calls, 'x'),
        );
        const controller = new ctor(...deps) as Record<
          string,
          (...a: unknown[]) => unknown
        >;
        const req = { user: {} };
        const args = argsFor(controller[method], req, KEY);
        expect(() => controller[method](...args)).toThrow(ForbiddenException);
        expect(calls).toHaveLength(0);
      },
    );

    const keyed = handlers(ctor).filter((m) =>
      needsKey((ctor.prototype as Record<string, () => unknown>)[m]),
    );
    if (keyed.length) {
      it.each(keyed)(
        '%s rejects a missing or malformed Idempotency-Key before the service',
        (method) => {
          const calls: unknown[][] = [];
          const deps = Array.from({ length: Math.max(ctor.length, 3) }, () =>
            recordingService(calls, 'x'),
          );
          const controller = new ctor(...deps) as Record<
            string,
            (...a: unknown[]) => unknown
          >;
          const req = universityTestRequest('tenant-9', 'user-9');
          for (const bad of [undefined, 'not a key!']) {
            expect(() =>
              controller[method](...argsFor(controller[method], req, bad)),
            ).toThrow(BadRequestException);
          }
          expect(calls).toHaveLength(0);
        },
      );
    }
  },
);
