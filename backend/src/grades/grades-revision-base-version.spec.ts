import { ConflictException, NotFoundException } from '@nestjs/common';
import { GradesRevisionService } from './grades-revision.service';

// BP-GRADE-CORRECT-001 / BP-GRADE-WITHDRAW-001 (feature-01 US-01.10, US-01.11,
// FR-010/FR-011): a correction or withdrawal request names the version it read.
// A stale version is refused with a typed 409 and no revision row is appended.
// The grade lookup applies the caller's real tenant predicate.
jest.mock('./grade-audit.helper', () => ({
  logGradeMutation: jest.fn(),
}));

const T = new Date('2026-11-09T10:00:00.000Z');
const OLDER = new Date(T.getTime() - 60_000);
const GRADE_ID = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const KEY = '00000000-0000-4000-8000-000000000015';

function setup(gradeTenant = 't1', updatedAt: Date = T) {
  const grade = {
    id: GRADE_ID,
    tenant_id: gradeTenant,
    assessment_id: 'a1',
    marks_obtained: 80,
    max_marks: 100,
    letter_grade: 'A',
    remarks: null,
    verified_at: T,
    deleted_at: null,
    updated_at: updatedAt,
    entered_by: 'teacher-1',
    class_sections: {
      classes: { organization_id: 'school-a' },
      programs: null,
    },
  };
  const prisma = {
    grades: {
      findFirst: jest.fn(async ({ where }) =>
        where.tenant_id === gradeTenant && where.id === GRADE_ID ? grade : null,
      ),
    },
    grade_revisions: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async () => ({ id: 'rev-1', status: 'PENDING' })),
    },
  };
  const ownership = { assertCanMutate: jest.fn(async () => undefined) };
  const audit = { log: jest.fn() };
  const service = new GradesRevisionService(
    prisma as never,
    audit as never,
    ownership as never,
  );
  return { service, prisma };
}

describe('BP-GRADE-CORRECT-001 / WITHDRAW-001 expected-version compare-and-set', () => {
  it('refuses a withdrawal against a stale version with a typed 409 and appends no revision', async () => {
    const { service, prisma } = setup('t1', T);

    const error = await service
      .requestRevision(
        GRADE_ID,
        't1',
        {
          action: 'WITHDRAW',
          client_key: KEY,
          reason: 'entered against the wrong learner',
          base_version: OLDER.toISOString(),
        },
        'requester-1',
        ['teacher'],
      )
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'GRADE.STALE_BASE_VERSION',
      current_version: T.toISOString(),
    });
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });

  it('appends one reasoned withdrawal revision when the base version is current', async () => {
    const { service, prisma } = setup('t1', T);

    await service.requestRevision(
      GRADE_ID,
      't1',
      {
        action: 'WITHDRAW',
        client_key: KEY,
        reason: 'entered against the wrong learner',
        base_version: T.toISOString(),
      },
      'requester-1',
      ['teacher'],
    );

    expect(prisma.grade_revisions.create).toHaveBeenCalledTimes(1);
    expect(prisma.grade_revisions.create.mock.calls[0][0].data).toMatchObject({
      action: 'WITHDRAW',
      grade_id: GRADE_ID,
      prior_marks_obtained: 80,
    });
  });

  it('second tenant: another tenant\'s grade is not found, never a base-version answer', async () => {
    const { service, prisma } = setup('t1', T);

    await expect(
      service.requestRevision(
        GRADE_ID,
        't2',
        {
          action: 'WITHDRAW',
          client_key: KEY,
          reason: 'probe from another tenant',
          base_version: T.toISOString(),
        },
        'requester-2',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });
});
