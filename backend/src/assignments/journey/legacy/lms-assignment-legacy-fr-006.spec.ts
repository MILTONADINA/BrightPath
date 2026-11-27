import { NotFoundException } from '@nestjs/common';
import { LmsSubmissionsController } from '../../../lms/lms-submissions.controller';
import { submitStudentAssignment } from '../../assignment-submit.helper';
import { AssignmentSubmissionsController } from '../../assignment-submissions.controller';
import { LMS_JOURNEY_OPERATION } from '../lms-assignment-journey.operations';
import { LmsJourneyAdmissionGuard } from '../lms-assignment-journey-admission.guard';
import {
  ASSIGNMENT,
  INTENT,
  LEARNER,
  STUDENT,
  TENANT,
  asPrisma,
  journeyPrismaMock,
} from '../lms-assignment-journey.spec-helper';
import {
  admissionCode,
  routeGuards,
  routeOperation,
} from './lms-assignment-legacy.spec-helper';

/**
 * FR-006 (legacy routes after DC-1, stage3 merge a39639c17): the one numbered, version-bound,
 * intent-keyed attempt service is feature 65's LmsAttemptSubmitService behind
 * POST /lms/assignments/:id/submit. The deprecated POST /assignments/:id/submit is denied until a
 * release profile admits it and can never serve a versioned assignment, so no versioned attempt
 * is created outside the one attempt service.
 */
function legacyPrisma(anchorKind: string) {
  const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
    assignment_submissions: Record<string, jest.Mock>;
  };
  prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
  prisma.lms_assignments.findFirst.mockResolvedValue({
    id: ASSIGNMENT,
    class_id: 'class-1',
    due_date: null,
    is_published: true,
    anchor_kind: anchorKind,
  });
  prisma.assignment_submissions = {
    findUnique: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
    updateMany: jest.fn(),
  };
  return prisma;
}

describe('FR-006 one attempt service behind both legacy submit routes', () => {
  it('the /lms submit route sends the intent-keyed request with the Idempotency-Key to the one attempt service', async () => {
    const submit = {
      submit: jest.fn().mockResolvedValue({ attempt: { id: 'att-1' } }),
    };
    const controller = new LmsSubmissionsController(
      submit as never,
      {} as never,
      {} as never,
    );
    const dto = { intent_id: INTENT, text: 'essay' };
    const req = {
      user: { sub: LEARNER, tenant_id: TENANT },
      headers: { 'idempotency-key': 'idem-key-1234' },
    };
    await controller.submit(ASSIGNMENT, dto as never, req as never);
    expect(submit.submit).toHaveBeenCalledWith(
      LEARNER,
      ASSIGNMENT,
      dto,
      'idem-key-1234',
    );
  });

  it('the legacy route sits behind the journey admission guard and answers RELEASE.OPERATION.DISABLED', async () => {
    const handler = AssignmentSubmissionsController.prototype.submit;
    expect(routeGuards(handler)).toContain(LmsJourneyAdmissionGuard);
    expect(routeOperation(handler)).toBe(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT);
    expect(await admissionCode(AssignmentSubmissionsController, handler)).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
  });

  it.each(['class_subject', 'course_offering'])(
    'the legacy path refuses a %s-anchored (versioned) assignment before any write',
    async (anchor) => {
      const prisma = legacyPrisma(anchor);
      await expect(
        submitStudentAssignment(asPrisma(prisma), {
          assignmentId: ASSIGNMENT,
          tenantId: TENANT,
          dto: { text_content: 'essay' },
          userId: LEARNER,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
      expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    },
  );
});
