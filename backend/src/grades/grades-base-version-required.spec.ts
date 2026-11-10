import { ConflictException } from '@nestjs/common';
import { validate } from 'class-validator';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { CreateGradeRevisionDto } from './dto/grade-revision.dto';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { assertBulkBaseVersionsCurrent } from './grades-upsert-base-version.helper';
import { GradesUpsertService } from './grades-upsert.service';
import { CreateGradeDto } from './dto/create-grade.dto';

// CTO answer 1 (features/feature-01-academic-publication.md, FR-004/FR-006):
// base_version is REQUIRED on draft save (PATCH), correction/withdrawal requests,
// and on any upsert or bulk-upsert write that targets an existing grade. Creating
// the first draft for a learner+assessment carries no base and is refused with a
// typed 409 when a live grade already exists. The fake Prisma applies the
// caller's real where-clause, so a missing tenant or deleted_at predicate fails.
jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn(async () => new Map()),
}));

const T = new Date('2026-11-09T10:00:00.000Z');
const IDS = {
  student: '11111111-1111-4111-8111-111111111111',
  subject: '22222222-2222-4222-8222-222222222222',
  assessment: '33333333-3333-4333-8333-333333333333',
  term: '44444444-4444-4444-8444-444444444444',
  cls: '55555555-5555-4555-8555-555555555555',
};

type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => row[k] === v);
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

function fakeTx(rows: Row[]) {
  return {
    grades: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          rows.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: { OR: Row[] } }) =>
        rows.filter((r) => where.OR.some((c) => matches(r, c))),
      ),
      update: jest.fn(async () => ({ id: 'g1' })),
      create: jest.fn(async () => ({ id: 'g2' })),
    },
  };
}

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

describe('BP-GRADE-DRAFT-001 base_version is required on draft save (PATCH)', () => {
  it('refuses a draft save that sends no base_version', async () => {
    const errors = await validate(
      Object.assign(new UpdateGradeDto(), { marks_obtained: 80 }),
    );

    expect(errors.map((e) => e.property)).toContain('base_version');
  });

  it('accepts a draft save that names the version it read', async () => {
    const errors = await validate(
      Object.assign(new UpdateGradeDto(), {
        marks_obtained: 80,
        base_version: T.toISOString(),
      }),
    );

    expect(errors).toHaveLength(0);
  });
});

describe('BP-GRADE-CORRECT-001 base_version is required on correction and withdrawal', () => {
  const request = {
    action: 'WITHDRAW',
    client_key: '00000000-0000-4000-8000-000000000105',
    reason: 'entered against the wrong learner',
  };

  it('refuses a correction or withdrawal request with no base_version', async () => {
    const errors = await validate(
      Object.assign(new CreateGradeRevisionDto(), request),
    );

    expect(errors.map((e) => e.property)).toContain('base_version');
  });

  it('accepts a request that names the version it read', async () => {
    const errors = await validate(
      Object.assign(new CreateGradeRevisionDto(), {
        ...request,
        base_version: T.toISOString(),
      }),
    );

    expect(errors).toHaveLength(0);
  });
});

describe('BP-GRADE-DRAFT-001 single upsert: a base is required once a grade exists', () => {
  it('refuses a save with no base_version when a live grade already exists, and writes nothing', async () => {
    const tx = fakeTx([liveRow({ updated_at: T })]);

    const error = await upsertOneGrade(tx as never, dto(), 'u1', 100).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'GRADE.STALE_BASE_VERSION',
      current_version: T.toISOString(),
    });
    expect(tx.grades.update).not.toHaveBeenCalled();
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('creates the first draft when no base_version is sent and no live grade exists', async () => {
    const tx = fakeTx([]);

    await upsertOneGrade(tx as never, dto(), 'u1', 100);

    expect(tx.grades.create).toHaveBeenCalledTimes(1);
    expect(tx.grades.update).not.toHaveBeenCalled();
  });
});

describe('BP-GRADE-DRAFT-001 bulk upsert: whole-batch refusal when a base is missing', () => {
  it('refuses the whole batch when one existing grade is sent without a base', async () => {
    const tx = fakeTx([liveRow({ updated_at: T })]);

    await expect(
      assertBulkBaseVersionsCurrent(tx as never, [dto()]),
    ).rejects.toMatchObject({
      response: { code: 'GRADE.STALE_BASE_VERSION', stale_rows: 1 },
    });
  });

  it('reads every batch row, not only the rows that sent a base', async () => {
    const tx = fakeTx([]);

    await assertBulkBaseVersionsCurrent(tx as never, [dto()]);

    expect(tx.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 1 }),
    );
  });
});

describe('BP-GRADE-DRAFT-001 create path: a second first-draft is a conflict', () => {
  function serviceWith(live: Row | null) {
    const tx = {
      grades: {
        findFirst: jest.fn(async ({ where }: { where: Row }) => {
          if (where.deleted_at === null) return live;
          return null;
        }),
        create: jest.fn(async () => ({ id: 'g2' })),
        update: jest.fn(async () => ({ id: 'g1' })),
      },
    };
    const prisma = {
      $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
    };
    const service = new GradesUpsertService(prisma as never, {} as never);
    return { service, tx };
  }

  const data = {
    tenant_id: 't1',
    student_id: IDS.student,
    subject_id: IDS.subject,
    assessment_id: IDS.assessment,
    class_section_id: IDS.cls,
    term_id: IDS.term,
    marks_obtained: 80,
    max_marks: 100,
    entered_by: 'u1',
  };

  it('refuses a create when a live grade already holds the learner+assessment slot', async () => {
    const { service, tx } = serviceWith(liveRow());

    await expect(service.createOrRestore(data as never)).rejects.toMatchObject({
      response: { code: 'GRADE.STALE_BASE_VERSION' },
    });
    expect(tx.grades.create).not.toHaveBeenCalled();
  });
});
