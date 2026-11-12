import { ForbiddenException } from '@nestjs/common';
import { ParticipationContestPrismaStore } from './participation-contest-prisma.store';
import { ParticipationContestsController } from './participation-contests.controller';

/**
 * FR-003 / features/feature-63 line 91 and 116 (CTO 2026-11-10): the learner can
 * raise a contest on their own indicator; a learner cannot contest a peer's
 * value. The store and controller run with a mocked Prisma client.
 */
describe('FR-003 learner raises a contest on their own indicator', () => {
  const TENANT = 'tenant-1';
  const SCHOOL = 'school-a';
  const LEARNER_STUDENT = '91000000-0000-4000-8000-000000000001';
  const VALUE = '92000000-0000-4000-8000-000000000001';
  const INTENT = '6f1c2a3e-9b7d-4c1e-8a55-0d2f7e9b1a20';

  it('FR-003 store admits the learner whose own row matches the caller', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({ id: LEARNER_STUDENT }),
      },
      student_enrollments: { findMany: jest.fn() },
    };
    const store = new ParticipationContestPrismaStore(prisma as never);
    const ok = await store.canRaiseFor(
      { tenantId: TENANT, organizationId: SCHOOL },
      'learner-1',
      LEARNER_STUDENT,
    );
    expect(ok).toBe(true);
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: LEARNER_STUDENT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          profile_id: 'learner-1',
        }),
      }),
    );
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('FR-003 store refuses a learner who is not the student and is not staff', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const store = new ParticipationContestPrismaStore(prisma as never);
    const ok = await store.canRaiseFor(
      { tenantId: TENANT, organizationId: SCHOOL },
      'learner-2',
      LEARNER_STUDENT,
    );
    expect(ok).toBe(false);
  });

  it('FR-003 controller lets the learner raise on their own value without a school role', async () => {
    const prisma = {
      participation_indicator_values: {
        findFirst: jest.fn().mockResolvedValue({
          organization_id: SCHOOL,
          student_id: LEARNER_STUDENT,
        }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ id: LEARNER_STUDENT }),
      },
    };
    const contests = {
      raiseContest: jest.fn().mockResolvedValue({ contestId: 'c1' }),
    };
    const controller = new ParticipationContestsController(
      contests as never,
      prisma as never,
    );
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      capabilityGrants: {
        'analytics.participation.contest.raise': {
          tenantWide: true,
          organizationIds: [],
        },
      },
    } as never;
    const out = await controller.raise(
      {
        value_id: VALUE,
        reason: 'Class attendance was recorded wrongly',
        intent_id: INTENT,
      } as never,
      req,
    );
    expect(out).toEqual({ contestId: 'c1' });
    expect(contests.raiseContest).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL },
      'learner-1',
      expect.objectContaining({ valueId: VALUE, intentId: INTENT }),
    );
  });

  it('FR-003 controller refuses a learner contesting a value that is not theirs', async () => {
    const prisma = {
      participation_indicator_values: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ organization_id: SCHOOL, student_id: 'other' }),
      },
      students: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const contests = { raiseContest: jest.fn() };
    const controller = new ParticipationContestsController(
      contests as never,
      prisma as never,
    );
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      capabilityGrants: {
        'analytics.participation.contest.raise': {
          tenantWide: false,
          organizationIds: ['school-b'],
        },
      },
    } as never;
    await expect(
      controller.raise(
        {
          value_id: VALUE,
          reason: 'Not mine to contest here',
          intent_id: INTENT,
        } as never,
        req,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(contests.raiseContest).not.toHaveBeenCalled();
  });
});
