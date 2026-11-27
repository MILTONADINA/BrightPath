import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  DEFAULT_MAX_MARKS,
  maxMarksColumns,
  maxMarksPatch,
} from './assessment-max-marks.helper';
import { dedupeOrCreateAssessment } from './assessment-tenant-guard';
import { updateAssessmentWithGradeFloor } from './assessment-grade-floor-update.helper';

// FR-006 (BPA-ACADEMIC-STRUCTURE): max_marks was a database integer and must not
// stay authoritative. The expand step writes both columns from one value and the
// application reads max_marks_exact (numeric(12,4)).

describe('FR-006 assessment maximum marks', () => {
  it('FR-006: a whole-number maximum writes the exact decimal and the legacy integer from one value', () => {
    const columns = maxMarksColumns(50);
    expect(columns.max_marks).toBe(50);
    expect(columns.max_marks_exact).toBeInstanceOf(Prisma.Decimal);
    expect(columns.max_marks_exact.toFixed(4)).toBe('50.0000');
    expect(JSON.stringify({ max: columns.max_marks_exact })).toBe(
      '{"max":"50"}',
    );
  });

  it('FR-006: a non-integer, zero or negative maximum is refused before any write', () => {
    for (const value of [12.5, 0, -5, Number.NaN, Number.MAX_VALUE]) {
      expect(() => maxMarksColumns(value)).toThrow(BadRequestException);
    }
  });

  it('FR-006: an update that does not send total_marks writes no maximum column', () => {
    expect(maxMarksPatch(undefined)).toEqual({});
    expect(maxMarksPatch(null)).toEqual({});
    const patch = maxMarksPatch(80);
    expect(patch.max_marks).toBe(80);
    expect(patch.max_marks_exact?.toFixed(4)).toBe('80.0000');
  });

  it('FR-006: the legacy default of 100 is written to both columns', () => {
    expect(DEFAULT_MAX_MARKS).toBe(100);
    expect(maxMarksColumns(DEFAULT_MAX_MARKS).max_marks_exact.toFixed(4)).toBe(
      '100.0000',
    );
  });

  it('FR-006: create writes max_marks_exact alongside max_marks', async () => {
    const db = fakeDb();
    await dedupeOrCreateAssessment(db.prisma as never, 'tenant-6', 'class-6', {
      name: 'Exact Max Exam',
      subject_id: 'subject-6',
      term_id: 'term-6',
      max_marks: 40,
    });
    expect(db.assessments.create).toHaveBeenCalledTimes(1);
    const data = db.assessments.create.mock.calls[0][0].data as {
      max_marks: number;
      max_marks_exact: Prisma.Decimal;
    };
    expect(data.max_marks_exact.toFixed(4)).toBe('40.0000');
  });

  it('FR-006: a replay compares the exact column, not the stale legacy integer', async () => {
    const prior = {
      id: 'a-prior',
      tenant_id: 'tenant-6',
      max_marks: 999, // stale legacy value must not decide the replay
      max_marks_exact: new Prisma.Decimal(50),
      type: 'exam',
      weight: null,
      passing_marks: null,
      due_date: null,
      date: null,
      description: null,
      course_id: null,
    };
    const db = fakeDb({ dup: { id: 'a-prior' }, prior });
    const replay = await dedupeOrCreateAssessment(
      db.prisma as never,
      'tenant-6',
      'class-6',
      {
        name: 'Exact Max Exam',
        subject_id: 'subject-6',
        term_id: 'term-6',
        max_marks: 50,
      },
    );
    expect(replay).toEqual(prior);
    expect(db.assessments.create).not.toHaveBeenCalled();

    await expect(
      dedupeOrCreateAssessment(db.prisma as never, 'tenant-6', 'class-6', {
        name: 'Exact Max Exam',
        subject_id: 'subject-6',
        term_id: 'term-6',
        max_marks: 60,
      }),
    ).rejects.toThrow('already exists with different details');
  });

  it('FR-006: an update with total_marks writes both maximum columns', async () => {
    const db = fakeDb({
      locked: {
        id: 'a-1',
        name: 'Exact Max Exam',
        subject_id: 'subject-6',
        class_section_id: 'class-6',
        term_id: 'term-6',
        max_marks_exact: new Prisma.Decimal(40),
      },
    });
    await updateAssessmentWithGradeFloor(
      db.prisma as never,
      'a-1',
      'tenant-6',
      40,
      60,
      { weight: 10 },
      { class_section_id: 'class-6', subject_id: 'subject-6' },
      {},
    );
    expect(db.assessments.updateManyAndReturn).toHaveBeenCalledTimes(1);
    const data = db.assessments.updateManyAndReturn.mock.calls[0][0].data as {
      max_marks: number;
      max_marks_exact: Prisma.Decimal;
    };
    expect(data.max_marks_exact.toFixed(4)).toBe('60.0000');
  });
});

function fakeDb(
  opts: {
    dup?: { id: string };
    prior?: Record<string, unknown>;
    locked?: Record<string, unknown>;
  } = {},
) {
  const assessments = {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) => {
        if (typeof where.id === 'string') return opts.prior ?? null;
        return opts.dup ?? null;
      },
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'a-new',
      ...data,
    })),
    updateManyAndReturn: jest.fn(
      async ({ data }: { data: Record<string, unknown> }) => [
        { id: 'a-1', ...data },
      ],
    ),
  };
  const tx = {
    assessments,
    grades: { count: jest.fn().mockResolvedValue(0) },
    $queryRaw: jest.fn().mockResolvedValue(opts.locked ? [opts.locked] : []),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  const prisma = {
    assessments,
    $transaction: jest.fn(async (cb: (client: unknown) => unknown) => cb(tx)),
  };
  return { prisma, assessments };
}
