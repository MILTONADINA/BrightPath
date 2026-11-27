// DC-1 (stage3 merge a39639c17): the learner's attempts are feature 65 lms_assignment_attempts
// read through LmsAssignmentLearnerReadService; submitting is feature 65's LmsAttemptSubmitService.
import { LmsAssignmentLearnerReadService } from './lms-assignment-learner-read.service';
import { LmsAttemptSubmitService } from '../../lms/lms-attempt-submit.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../lms/lms-model-fake-prisma.spec-helper';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  ORG,
  TENANT,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

const FILE = '00000000-0000-4000-8000-0000000000f1';

describe('US-64.2 submit work and see truthful states', () => {
  it('a file in scanning shows as a file state on a committed attempt, never as the attempt state', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT, attempt_no: 1, state: 'submitted' },
    ]);
    prisma.lms_attempt_versions.findFirst.mockResolvedValue({ file_id: FILE });
    const port = {
      statesFor: jest.fn().mockResolvedValue(new Map([[FILE, 'SCANNING']])),
    };
    const page = await new LmsAssignmentLearnerReadService(
      asPrisma(prisma),
      port,
    ).listMine(TENANT, LEARNER, ASSIGNMENT, {});
    expect(page.data[0]).toMatchObject({
      state: 'submitted',
      submitted: true,
      files: [{ fileId: FILE, state: 'SCANNING' }],
    });
    expect(port.statesFor.mock.calls[0][0]).toMatchObject({
      tenantId: TENANT,
      organizationId: ORG,
      ownerPrincipalId: LEARNER,
    });
  });

  it('with no committed attempt nothing reads as submitted', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT, attempt_no: 1, state: 'draft' },
    ]);
    const port = { statesFor: jest.fn() };
    const page = await new LmsAssignmentLearnerReadService(
      asPrisma(prisma),
      port,
    ).listMine(TENANT, LEARNER, ASSIGNMENT, {});
    expect(page.data.map((a) => a.submitted)).toEqual([false]);
    expect(port.statesFor).not.toHaveBeenCalled();
  });

  it('submitting twice with the same intent yields one attempt', async () => {
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      const { prisma, tables } = buildFakePrisma();
      seedPublishedAssignment(tables);
      const service = new LmsAttemptSubmitService(prisma as never);
      const first = await service.submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, text: 'w' } as never,
        'idem-1',
      );
      const second = await service.submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, text: 'w' } as never,
        'idem-1',
      );
      expect(second.attempt.id).toBe(first.attempt.id);
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
