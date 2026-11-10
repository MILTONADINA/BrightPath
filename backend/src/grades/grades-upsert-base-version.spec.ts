import { BadRequestException, ConflictException } from '@nestjs/common';
import { upsertOneGrade } from './grade-upsert-one.helper';
import {
  assertBulkBaseVersionsCurrent,
  refuseBaseVersionOnCreate,
} from './grades-upsert-base-version.helper';
import { CreateGradeDto } from './dto/create-grade.dto';

// BP-GRADE-DRAFT-001 (feature-01 US-01.4, FR-004): a draft save that names the
// version it read (base_version) is refused with a typed 409 when that row changed,
// vanished or belongs to another tenant; nothing is written. The fake Prisma
// applies the caller's real where-clause, so a missing tenant predicate would
// match the other tenant's row and fail these tests.
jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn(async () => new Map()),
}));

const T = new Date('2026-11-09T10:00:00.000Z');
const OLDER = new Date(T.getTime() - 60_000);
const IDS = {
  student: '11111111-1111-4111-8111-111111111111',
  subject: '22222222-2222-4222-8222-222222222222',
  assessment: '33333333-3333-4333-8333-333333333333',
  term: '44444444-4444-4444-8444-444444444444',
  cls: '55555555-5555-4555-8555-555555555555',
};

function dto(overrides: Partial<CreateGradeDto> = {}): CreateGradeDto {
  return {
    tenant_id: 't1',
    student_id: IDS.student,
    subject_id: IDS.subject,
    assessment_id: IDS.assessment,
    class_id: IDS.cls,
    term_id: IDS.term,
    marks_obtained: 80,
    max_marks: 100,
    letter_grade: 'A',
    ...overrides,
  } as CreateGradeDto;
}

type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => row[k] === v);
}

function fakeTx(rows: Row[]) {
  const tx = {
    grades: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        return rows.find((r) => matches(r, where)) ?? null;
      }),
      findMany: jest.fn(async ({ where }: { where: { OR: Row[] } }) => {
        return rows.filter((r) => where.OR.some((c) => matches(r, c)));
      }),
      update: jest.fn(async () => ({ id: 'g1' })),
      create: jest.fn(async () => ({ id: 'g2' })),
    },
  };
  return tx;
}

function liveRow(over: Row = {}): Row {
  return {
    id: 'g1',
    tenant_id: 't1',
    student_id: IDS.student,
    subject_id: IDS.subject,
    assessment_id: IDS.assessment,
    term_id: IDS.term,
    updated_at: T,
    deleted_at: null,
    withdrawn_at: null,
    verified_at: null,
    ...over,
  };
}

describe('BP-GRADE-DRAFT-001 single-row draft save (US-01.4)', () => {
  it('refuses a save whose base version is stale, writes nothing and keeps both versions', async () => {
    const tx = fakeTx([liveRow({ updated_at: T })]);

    const error = await upsertOneGrade(
      tx as never,
      dto({ base_version: OLDER.toISOString() }),
      'u1',
      100,
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'GRADE.STALE_BASE_VERSION',
      stale_rows: 1,
    });
    expect(tx.grades.update).not.toHaveBeenCalled();
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('saves when the base version is the current row version', async () => {
    const tx = fakeTx([liveRow({ updated_at: T })]);

    await upsertOneGrade(
      tx as never,
      dto({ base_version: T.toISOString() }),
      'u1',
      100,
    );

    expect(tx.grades.update).toHaveBeenCalledTimes(1);
  });

  it('refuses a versioned save when the row was soft-deleted meanwhile', async () => {
    const tx = fakeTx([liveRow({ deleted_at: T })]);

    await expect(
      upsertOneGrade(
        tx as never,
        dto({ base_version: T.toISOString() }),
        'u1',
        100,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.grades.update).not.toHaveBeenCalled();
  });

  it("second tenant: a row with the same key in another tenant is not the editor's version", async () => {
    const tx = fakeTx([liveRow({ tenant_id: 't2', updated_at: T })]);

    await expect(
      upsertOneGrade(
        tx as never,
        dto({ tenant_id: 't1', base_version: T.toISOString() }),
        'u1',
        100,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.grades.update).not.toHaveBeenCalled();
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('refuses a save with no base version once the grade exists (CTO answer 1: base required on update)', async () => {
    const tx = fakeTx([liveRow({ updated_at: T })]);

    await expect(
      upsertOneGrade(tx as never, dto(), 'u1', 100),
    ).rejects.toMatchObject({
      response: {
        code: 'GRADE.STALE_BASE_VERSION',
        current_version: T.toISOString(),
      },
    });
    expect(tx.grades.update).not.toHaveBeenCalled();
  });
});

describe('BP-GRADE-DRAFT-001 bulk draft save (US-01.4, whole-batch refusal)', () => {
  const second = {
    student_id: '66666666-6666-4666-8666-666666666666',
  };

  it('refuses the whole batch when any row is stale and writes nothing', async () => {
    const tx = fakeTx([
      liveRow({ updated_at: T }),
      liveRow({ id: 'g2', student_id: second.student_id, updated_at: T }),
    ]);

    await expect(
      assertBulkBaseVersionsCurrent(tx as never, [
        dto({ base_version: T.toISOString() }),
        dto({
          student_id: second.student_id,
          base_version: OLDER.toISOString(),
        }),
      ]),
    ).rejects.toMatchObject({
      response: { code: 'GRADE.STALE_BASE_VERSION', stale_rows: 1 },
    });
  });

  it('passes when every row is current and bounds the read to the batch', async () => {
    const tx = fakeTx([liveRow({ updated_at: T })]);

    await assertBulkBaseVersionsCurrent(tx as never, [
      dto({ base_version: T.toISOString() }),
      dto({ student_id: second.student_id }),
    ]);

    expect(tx.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2 }),
    );
  });

  it('reads every batch row when no row sends a base version (a first draft is checked too)', async () => {
    const tx = fakeTx([]);

    await assertBulkBaseVersionsCurrent(tx as never, [dto()]);

    expect(tx.grades.findMany).toHaveBeenCalledTimes(1);
  });
});

describe('BP-GRADE-DRAFT-001 create path refuses a base version', () => {
  it('rejects base_version on create instead of ignoring it', () => {
    expect(() =>
      refuseBaseVersionOnCreate({ base_version: T.toISOString() }),
    ).toThrow(BadRequestException);
  });

  it('allows a create without base_version', () => {
    expect(() => refuseBaseVersionOnCreate({})).not.toThrow();
  });
});
