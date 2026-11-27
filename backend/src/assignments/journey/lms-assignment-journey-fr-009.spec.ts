import { Prisma } from '@prisma/client';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { boundedScore } from './lms-assignment-result.helper';
import {
  ATTEMPT,
  INTENT,
  RESULT,
  TEACHER,
  TENANT,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
    };
  },
);

function setup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  // DC-1: a feature 65 attempt bound to policy version 1 whose maximum is 20.
  withScopedAttempt(prisma, { maxScore: new Prisma.Decimal(20) });
  prisma.assignment_results.create.mockResolvedValue({
    id: 'r2',
    result_version: 2,
    state: 'DRAFT',
  });
  return { prisma, service: new LmsAssignmentResultService(asPrisma(prisma)) };
}

describe('FR-009 exact bounded marks and superseding result versions', () => {
  it('bounds the exact decimal by the version maximum', () => {
    expect(boundedScore('19.75', new Prisma.Decimal(20)).toString()).toBe(
      '19.75',
    );
    expect(() => boundedScore('20.01', new Prisma.Decimal(20))).toThrow();
  });

  it('a correction creates a new version that supersedes, never overwrites', async () => {
    const { prisma, service } = setup();
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: RESULT, result_version: 1 });
    const out = await service.record(TENANT, TEACHER, ATTEMPT, {
      intent_id: INTENT,
      score: '15.50',
      action: 'SAVE',
      baseResultVersion: 1,
    });
    expect(out.body.resultVersion).toBe(2);
    const data = prisma.assignment_results.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      result_version: 2,
      supersedes_id: RESULT,
      state: 'DRAFT',
    });
    expect(data.score).toEqual(new Prisma.Decimal('15.50'));
    expect(prisma.assignment_results.updateMany).not.toHaveBeenCalled();
  });

  it('a stale base version is refused with 409', async () => {
    const { prisma, service } = setup();
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: RESULT, result_version: 2 });
    expect(
      await codeOf(
        service.record(TENANT, TEACHER, ATTEMPT, {
          intent_id: INTENT,
          score: '1',
          action: 'SAVE',
          baseResultVersion: 1,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.STALE_BASE_RESULT');
  });

  it('a score over the maximum is 422', async () => {
    const { service } = setup();
    expect(
      await codeOf(
        service.record(TENANT, TEACHER, ATTEMPT, {
          intent_id: INTENT,
          score: '21',
          action: 'SAVE',
          baseResultVersion: 0,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE');
  });

  it('earlier versions stay retrievable as lineage', async () => {
    const { prisma, service } = setup();
    const at = new Date();
    prisma.assignment_results.findMany.mockResolvedValue([
      {
        id: 'r2',
        result_version: 2,
        score: new Prisma.Decimal(15),
        feedback: null,
        state: 'DRAFT',
        supersedes_id: RESULT,
        delivery_state: 'PENDING',
        created_at: at,
      },
      {
        id: RESULT,
        result_version: 1,
        score: new Prisma.Decimal(12),
        feedback: null,
        state: 'DRAFT',
        supersedes_id: null,
        delivery_state: 'PENDING',
        created_at: at,
      },
    ]);
    const page = await service.history(TENANT, TEACHER, ATTEMPT, {
      limit: 500,
    });
    expect(page.data.map((r) => r.resultVersion)).toEqual([2, 1]);
    expect(prisma.assignment_results.findMany.mock.calls[0][0].take).toBe(100);
  });
});
