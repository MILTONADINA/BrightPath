import { ConflictException, ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import { updateGradeWithAssessmentLock } from './grade-update-locked.helper';
import { GradesController } from './grades.controller';
import { UpdateGradeDto } from './dto/update-grade.dto';

// BP-GRADE-DRAFT-001 (feature-01 US-01.4, FR-004): a draft save carries the base
// version the editor last read. A stale base is refused with a typed 409 and
// nothing is written; a current base saves; another tenant's grade never matches.
jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn().mockResolvedValue(new Map()),
}));

const T = new Date('2026-11-09T10:00:00.000Z');
const GRADE_ID = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';

function setup(current: Date | null = T) {
  const tx = {
    grades: {
      findFirst: jest.fn().mockImplementation(async ({ where }) => {
        if (current === null || where.tenant_id !== 't1') return null;
        return { updated_at: current };
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = { $transaction: jest.fn((cb) => cb(tx)) };
  return { prisma, tx };
}

describe('BP-GRADE-DRAFT-001 draft save compare-and-set (US-01.4)', () => {
  it('refuses a save against a stale base version with a typed 409 and writes nothing', async () => {
    const { prisma, tx } = setup(T);
    const stale = new Date(T.getTime() - 60_000);

    await expect(
      updateGradeWithAssessmentLock(prisma as never, {
        id: GRADE_ID,
        tenantId: 't1',
        assessmentId: 'a1',
        data: { marks_obtained: 80 },
        baseUpdatedAt: stale,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('returns the current version in the 409 so the editor keeps both values', async () => {
    const { prisma } = setup(T);
    const error = await updateGradeWithAssessmentLock(prisma as never, {
      id: GRADE_ID,
      tenantId: 't1',
      assessmentId: 'a1',
      data: { marks_obtained: 80 },
      baseUpdatedAt: new Date(T.getTime() - 1),
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'GRADE.STALE_BASE_VERSION',
      current_version: T.toISOString(),
    });
  });

  it('applies the save when the base version is the current version, guarded by verified_at', async () => {
    const { prisma, tx } = setup(T);

    await updateGradeWithAssessmentLock(prisma as never, {
      id: GRADE_ID,
      tenantId: 't1',
      assessmentId: 'a1',
      data: { marks_obtained: 80 },
      baseUpdatedAt: T,
    });

    expect(tx.grades.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: GRADE_ID, tenant_id: 't1', verified_at: null },
      }),
    );
  });

  it('second tenant: a grade id from another tenant is refused as stale and nothing is written', async () => {
    const { prisma, tx } = setup(T);

    await expect(
      updateGradeWithAssessmentLock(prisma as never, {
        id: GRADE_ID,
        tenantId: 't2',
        assessmentId: 'a1',
        data: { marks_obtained: 80 },
        baseUpdatedAt: T,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.grades.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't2' }),
      }),
    );
    expect(tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('a save without a base version keeps the existing behaviour (no base check)', async () => {
    const { prisma, tx } = setup(T);

    await updateGradeWithAssessmentLock(prisma as never, {
      id: GRADE_ID,
      tenantId: 't1',
      assessmentId: 'a1',
      data: { marks_obtained: 80 },
    });

    expect(tx.grades.findFirst).not.toHaveBeenCalled();
    expect(tx.grades.updateMany).toHaveBeenCalledTimes(1);
  });

  it('the DTO accepts only an ISO date-time base version', async () => {
    const good = Object.assign(new UpdateGradeDto(), {
      base_version: T.toISOString(),
    });
    const bad = Object.assign(new UpdateGradeDto(), { base_version: 'soon' });

    expect(await validate(good)).toHaveLength(0);
    expect(await validate(bad)).not.toHaveLength(0);
  });

  it('sibling school: the draft-save route refuses before any write when the caller holds no role in that school', async () => {
    const gradesService = { update: jest.fn() };
    const ownership = {
      assertCanMutate: jest
        .fn()
        .mockRejectedValue(
          new ForbiddenException(
            'No role row authorizes this grade in its school',
          ),
        ),
    };
    const controller = new GradesController(
      gradesService as never,
      ownership as never,
    );
    const dto = Object.assign(new UpdateGradeDto(), {
      marks_obtained: 80,
      base_version: T.toISOString(),
    });

    await expect(
      controller.update(GRADE_ID, dto, {
        user: { sub: 'teacher1', tenant_id: 't1' },
        authorizedRoles: ['teacher'],
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(gradesService.update).not.toHaveBeenCalled();
  });
});
