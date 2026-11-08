import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { LmsSubmissionsService } from './lms-submissions.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  atTimestampVersion,
  timestampMatchesVersion,
} from '../common/timestamp-version';

const D = new Date('2026-01-01T00:00:00.000Z');

function submissionRow(over: Record<string, unknown> = {}) {
  return {
    id: 'sub1',
    tenant_id: 't1',
    assignment_id: 'a1',
    student_id: 'stud1',
    submission_text: 'answer',
    file_urls: ['f1', 'f2'],
    submitted_at: D,
    status: 'submitted',
    score: null,
    feedback: null,
    graded_by: null,
    graded_at: null,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

/**
 * The assignment shape the submit policy now selects. Defaults are the
 * "open for submission" case: published, class-bound, no due date.
 */
function assignmentRow(over: Record<string, unknown> = {}) {
  return {
    id: 'a1',
    class_id: 'c1',
    due_date: null,
    is_published: true,
    allow_late_submission: false,
    ...over,
  };
}

describe('LmsSubmissionsService', () => {
  let service: LmsSubmissionsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      students: { findFirst: jest.fn() },
      student_enrollments: { findFirst: jest.fn() },
      lms_assignments: { findFirst: jest.fn() },
      assignment_submissions: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsSubmissionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(LmsSubmissionsService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = { submission_text: 'answer', file_urls: ['f1', 'f2'] };

  /** Caller is a student in t1, enrolled in the assignment's class. */
  function arrange(over: Record<string, unknown> = {}) {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.lms_assignments.findFirst.mockResolvedValue(assignmentRow(over));
    prisma.student_enrollments.findFirst.mockResolvedValue({ id: 'enr1' });
    prisma.assignment_submissions.findFirst.mockResolvedValue(null);
  }

  function noWrite() {
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.update).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
  }

  const T0 = new Date('2026-02-01T09:00:00.000Z');
  const T1 = new Date('2026-02-01T09:00:05.000Z');

  function same(a: unknown, b: unknown): boolean {
    if (a instanceof Date && b instanceof Date)
      return a.getTime() === b.getTime();
    return (a ?? null) === (b ?? null);
  }

  /**
   * Back the mocked Prisma with ONE mutable row so the compare-and-set is
   * exercised for real rather than asserted on as a query shape: updateMany
   * applies its data ONLY when every sampled column still matches, exactly as
   * Postgres would. `update` stays wired to the unconditional
   * overwrite-by-id it used to be, so a reverted fix visibly clobbers the row
   * instead of silently no-op'ing.
   */
  function wireRow(row: Record<string, unknown>) {
    prisma.assignment_submissions.findFirst.mockImplementation(async () => ({
      ...row,
    }));
    prisma.assignment_submissions.findUnique.mockImplementation(async () => ({
      ...submissionRow(),
      ...row,
    }));
    prisma.assignment_submissions.updateMany.mockImplementation(
      async ({ where, data }: any) => {
        const cas = [
          'id',
          'tenant_id',
          'student_id',
          'status',
          'updated_at',
          'graded_at',
        ];
        const matched = cas.every(
          (col) =>
            !(col in where) ||
            (col === 'updated_at'
              ? timestampMatchesVersion(row[col], where[col])
              : same(where[col], row[col])),
        );
        if (!matched) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
    );
    prisma.assignment_submissions.update.mockImplementation(
      async ({ data }: any) => {
        Object.assign(row, data);
        return { ...submissionRow(), ...row };
      },
    );
    return row;
  }

  /** A live, ungraded submission row for `stud1` in tenant `t1`. */
  function liveRow(over: Record<string, unknown> = {}) {
    return wireRow({
      id: 'sub1',
      tenant_id: 't1',
      student_id: 'stud1',
      status: 'submitted',
      updated_at: T0,
      graded_at: null,
      submission_text: 'ORIGINAL-WORK',
      score: null,
      feedback: null,
      graded_by: null,
      ...over,
    });
  }

  it('throws 400 when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });

  it('throws 404 when the caller has no student record', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws 404 when the assignment is not in the tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.lms_assignments.findFirst.mockResolvedValue(null);
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });

  it('scopes the assignment lookup by tenant_id (RLS is bypassed)', async () => {
    arrange();
    prisma.assignment_submissions.create.mockResolvedValue(submissionRow());
    await service.submit('u1', 'a1', dto);
    expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'a1', tenant_id: 't1' },
      }),
    );
  });

  // ---- publish gate (parity with assignment-submit.helper) -----------------
  it('rejects a submission to an unpublished (draft) assignment', async () => {
    arrange({ is_published: false });
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    noWrite();
    // The publish gate must fire before the roster lookup.
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  // ---- class-enrolment gate ------------------------------------------------
  it('rejects a student who is not enrolled in the assignment class', async () => {
    arrange();
    prisma.student_enrollments.findFirst.mockResolvedValue(null);
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    noWrite();
  });

  // A class-less LMS assignment is supported (create-lms-assignment.dto.ts
  // marks class_id @IsOptional), so it must stay submittable — there is simply
  // no roster to bind to. The publish gate and late policy still apply; only
  // the enrolment lookup is skipped. See lms-submit-policy.helper.ts step 3.
  it('allows a class-less assignment without consulting the roster', async () => {
    arrange({ class_id: null });
    prisma.assignment_submissions.create.mockResolvedValue(submissionRow());
    await service.submit('u1', 'a1', dto);
    expect(prisma.assignment_submissions.create).toHaveBeenCalled();
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  // ---- due-date / late policy ---------------------------------------------
  it('rejects a past-due submission when late work is not allowed', async () => {
    arrange({
      due_date: new Date(Date.now() - 60_000),
      allow_late_submission: false,
    });
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    noWrite();
  });

  it("writes status 'late' (not 'submitted') when past due and late work is allowed", async () => {
    arrange({
      due_date: new Date(Date.now() - 60_000),
      allow_late_submission: true,
    });
    prisma.assignment_submissions.create.mockResolvedValue(
      submissionRow({ status: 'late' }),
    );
    const out = await service.submit('u1', 'a1', dto);
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data.status).toBe('late');
    expect(out.status).toBe('late');
  });

  it("writes status 'submitted' when the due date has not passed", async () => {
    arrange({
      due_date: new Date(Date.now() + 60_000),
      allow_late_submission: false,
    });
    prisma.assignment_submissions.create.mockResolvedValue(submissionRow());
    await service.submit('u1', 'a1', dto);
    expect(
      prisma.assignment_submissions.create.mock.calls[0][0].data.status,
    ).toBe('submitted');
  });

  it('creates a new submission when none exists (tenant/student from JWT)', async () => {
    arrange();
    prisma.assignment_submissions.create.mockResolvedValue(submissionRow());
    const out = await service.submit('u1', 'a1', dto);
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe('t1');
    expect(data.student_id).toBe('stud1');
    expect(data.assignment_id).toBe('a1');
    expect(data.status).toBe('submitted');
    expect(data.submitted_at).toBeInstanceOf(Date);
    expect(data.file_urls).toEqual(['f1', 'f2']);
    expect(prisma.assignment_submissions.update).not.toHaveBeenCalled();
    expect(out).toMatchObject({ id: 'sub1', file_urls: ['f1', 'f2'] });
  });

  it('updates the existing row on re-submit instead of duplicating', async () => {
    arrange();
    const row = liveRow();
    await service.submit('u1', 'a1', dto);
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).toHaveBeenCalledTimes(1);
    expect(row.submission_text).toBe('answer');
    expect(row.status).toBe('submitted');
  });

  // ---- R86 concurrent-grade CAS (F0923) ------------------------------------
  // The sampled `status === 'graded'` check alone is a TOCTOU: a teacher who
  // grades between the student's policy read and their write was overwritten by
  // an unconditional update({ where: { id } }). Both requests reported success
  // and the fresh work kept the teacher's score/feedback/graded_by/graded_at.
  it('rejects the re-submit when the row is graded between the policy read and the write', async () => {
    arrange();
    const row = liveRow();
    // Interleave: the grader commits AFTER the student's sample, BEFORE the write.
    prisma.assignment_submissions.findFirst.mockImplementation(async () => {
      const sample = { ...row };
      Object.assign(row, {
        status: 'graded',
        score: 88,
        feedback: 'TEACHER-FEEDBACK',
        graded_by: 'teacher-9',
        graded_at: T1,
        updated_at: T1,
      });
      return sample;
    });

    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );

    // The grade survived intact and the new work was NOT written.
    expect(row.status).toBe('graded');
    expect(row.score).toBe(88);
    expect(row.graded_by).toBe('teacher-9');
    expect(row.feedback).toBe('TEACHER-FEEDBACK');
    expect(row.graded_at).toBe(T1);
    expect(row.submission_text).toBe('ORIGINAL-WORK');
  });

  it('rejects the re-submit when the row changed under it without a status change', async () => {
    arrange();
    const row = liveRow();
    prisma.assignment_submissions.findFirst.mockImplementation(async () => {
      const sample = { ...row };
      // Teacher returns feedback only — status stays 'submitted', row moves on.
      Object.assign(row, { feedback: 'SEE-ME', updated_at: T1 });
      return sample;
    });

    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(row.feedback).toBe('SEE-ME');
    expect(row.submission_text).toBe('ORIGINAL-WORK');
  });

  it('re-submits successfully when no concurrent write occurred (uncontended path)', async () => {
    arrange();
    const row = liveRow();

    const out = await service.submit('u1', 'a1', dto);

    expect(prisma.assignment_submissions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'sub1',
          tenant_id: 't1',
          student_id: 'stud1',
          status: 'submitted',
          updated_at: atTimestampVersion(T0),
          graded_at: null,
        }),
      }),
    );
    expect(row.submission_text).toBe('answer');
    expect(out).toMatchObject({
      id: 'sub1',
      submission_text: 'answer',
      status: 'submitted',
    });
  });

  // Grade-immutability (R43): once a submission is graded it must not be
  // re-submitted — that reverted status to 'submitted' with fresh content while
  // the stale score/graded_by persisted (silent edit-after-grade). 409, no write.
  it('rejects a re-submit once the submission has been graded (409, no overwrite)', async () => {
    arrange();
    prisma.assignment_submissions.findFirst.mockResolvedValue({
      id: 'sub1',
      status: 'graded',
    });
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    noWrite();
  });

  // Parity with submitStudentAssignment: a 'returned' row goes back for
  // re-grading, so the stale grade must not survive alongside the new work.
  it("clears the stale grade when re-submitting a 'returned' submission", async () => {
    arrange();
    const row = liveRow({
      status: 'returned',
      score: 42,
      feedback: 'REDO-THIS',
      graded_by: 'teacher-9',
      graded_at: T0,
    });
    await service.submit('u1', 'a1', dto);
    const data = prisma.assignment_submissions.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({
      status: 'submitted',
      score: null,
      feedback: null,
      graded_by: null,
      graded_at: null,
    });
    expect(row.score).toBeNull();
    expect(row.graded_by).toBeNull();
  });

  it('leaves the grade columns untouched on a normal re-submit', async () => {
    arrange();
    liveRow();
    await service.submit('u1', 'a1', dto);
    const data = prisma.assignment_submissions.updateMany.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('score');
    expect(data).not.toHaveProperty('graded_by');
  });

  it('reports a conflict when the row disappears between the write and the reload', async () => {
    arrange();
    liveRow();
    prisma.assignment_submissions.findUnique.mockResolvedValue(null);

    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.assignment_submissions.updateMany).toHaveBeenCalledTimes(1);
  });

  it('defaults submission_text to null and file_urls to [] when omitted', async () => {
    arrange();
    prisma.assignment_submissions.create.mockResolvedValue(
      submissionRow({ submission_text: null, file_urls: null }),
    );
    await service.submit('u1', 'a1', {});
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data.submission_text).toBeNull();
    expect(data.file_urls).toEqual([]);
  });
});
