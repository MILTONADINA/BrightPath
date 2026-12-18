import { ConflictException } from '@nestjs/common';
import {
  saveStudentAssignmentDraft,
  submitStudentAssignment,
} from './assignment-submit.helper';
import { atTimestampVersion } from '../common/timestamp-version';
import { scenario0640 } from '../lms/lms-assignment-model-anchor-scenarios.spec-helper';

const TENANT = 't-submit-helper';
const ASG_ID = 'asg-submit-helper';
const STUDENT_USER = 'profile-submit-helper';
const STUDENT_ID = 'student-submit-helper';

const uniqueViolation = () =>
  Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

const existingRow = (over: Record<string, unknown> = {}) => ({
  id: 'submission-tagged-1',
  status: 'submitted',
  updated_at: new Date('2026-08-16T07:00:00.000Z'),
  graded_at: null,
  ...over,
});

describe('assignment-submit.helper', () => {
  let prisma: any;

  beforeEach(() => {
    prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT_ID }) },
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: ASG_ID,
          class_id: 'class-tagged-1',
          due_date: null,
          is_published: true,
          allow_late_submission: false,
        }),
      },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enrolment-tagged-1' }),
      },
      assignment_submissions: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
  });

  afterEach(() => jest.clearAllMocks());

  const submit = () =>
    submitStudentAssignment(prisma, {
      assignmentId: ASG_ID,
      tenantId: TENANT,
      dto: { text_content: 'tagged answer' },
      userId: STUDENT_USER,
    });

  describe('concurrent-create race (P2002)', () => {
    it('recovers the row a concurrent insert already created and updates it instead of duplicating', async () => {
      const existing = existingRow();
      prisma.assignment_submissions.findUnique
        .mockResolvedValueOnce(null) // pre-check: nothing yet
        .mockResolvedValueOnce(existing) // post-P2002 re-read: the racer's row
        .mockResolvedValueOnce({ id: existing.id, status: 'submitted' }); // read-back
      prisma.assignment_submissions.create.mockRejectedValue(uniqueViolation());

      const res = await submit();

      expect(res).toEqual({ id: 'submission-tagged-1', status: 'submitted' });
      // Exactly one insert attempt — no retry storm.
      expect(prisma.assignment_submissions.create).toHaveBeenCalledTimes(1);
      // The update is tenant-scoped (Prisma bypasses RLS) AND compare-and-set on
      // the sampled row, so a grade landing mid-flight cannot be overwritten.
      expect(prisma.assignment_submissions.updateMany).toHaveBeenCalledWith({
        where: {
          id: existing.id,
          tenant_id: TENANT,
          status: 'submitted',
          updated_at: atTimestampVersion(existing.updated_at),
          graded_at: null,
        },
        data: expect.objectContaining({
          status: 'submitted',
          submission_text: 'tagged answer',
        }),
      });
      // Every read of the submission row — pre-check, post-P2002 re-read and
      // read-back — carries the tenant predicate (Prisma bypasses RLS).
      expect(prisma.assignment_submissions.findUnique).toHaveBeenCalledTimes(3);
      for (const [args] of prisma.assignment_submissions.findUnique.mock
        .calls) {
        expect(args.where).toEqual(
          expect.objectContaining({ tenant_id: TENANT }),
        );
      }
      expect(prisma.assignment_submissions.findUnique).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: {
            assignment_id_student_id: {
              assignment_id: ASG_ID,
              student_id: STUDENT_ID,
            },
            tenant_id: TENANT,
          },
        }),
      );
      expect(prisma.assignment_submissions.findUnique).toHaveBeenNthCalledWith(
        3,
        {
          where: { id: existing.id, tenant_id: TENANT },
        },
      );
    });

    it('rethrows the unique violation when the racing row is gone again, without writing', async () => {
      prisma.assignment_submissions.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      prisma.assignment_submissions.create.mockRejectedValue(uniqueViolation());

      await expect(submit()).rejects.toMatchObject({ code: 'P2002' });
      expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    });

    it('rethrows a non-P2002 database error unchanged and never re-reads or updates', async () => {
      prisma.assignment_submissions.create.mockRejectedValue(
        Object.assign(new Error('foreign key violated'), { code: 'P2003' }),
      );

      await expect(submit()).rejects.toThrow('foreign key violated');
      // Only the pre-check read happened; no recovery attempt, no write.
      expect(prisma.assignment_submissions.findUnique).toHaveBeenCalledTimes(1);
      expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    });

    it('surfaces the graded lock when the racing row was graded in between', async () => {
      prisma.assignment_submissions.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existingRow({ status: 'graded' }));
      prisma.assignment_submissions.create.mockRejectedValue(uniqueViolation());

      const error = await submit().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toContain('already been graded');
      expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('read-back after a matched update', () => {
    it('409s instead of returning nothing when the row disappears before the read-back', async () => {
      prisma.assignment_submissions.findUnique
        .mockResolvedValueOnce(existingRow()) // pre-check: editable row
        .mockResolvedValueOnce(null); // read-back: deleted mid-request

      const error = await submit().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe('Submission no longer exists');
      expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
    });
  });

  describe('saveStudentAssignmentDraft', () => {
    it('creates an empty draft with status draft, never submitted', async () => {
      prisma.assignment_submissions.create.mockResolvedValue({
        id: 'draft-tagged-1',
        status: 'draft',
      });

      const res = await saveStudentAssignmentDraft(prisma, {
        assignmentId: ASG_ID,
        tenantId: TENANT,
        dto: {},
        userId: STUDENT_USER,
      });

      expect(res).toEqual({ id: 'draft-tagged-1', status: 'draft' });
      const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        assignment_id: ASG_ID,
        student_id: STUDENT_ID,
        status: 'draft',
      });
      // A field the caller never sent is OMITTED, not written as null. On a
      // create the column is null either way; on an UPDATE the difference is
      // the student's answer.
      expect(data).not.toHaveProperty('submission_text');
      expect(data).not.toHaveProperty('submission_notes');
      expect(data.updated_at).toBeInstanceOf(Date);
      expect(data).not.toHaveProperty('submitted_at');
    });

    /**
     * THE DEFECT. `submission_text: dto.text_content ?? null` blanked the
     * stored answer on ANY partial save. It was reachable every day: the portal
     * read `text_content` off a response that only carries `submission_text`,
     * so the editor reloaded EMPTY and the next Save Draft wrote that emptiness
     * over the student's work.
     */
    it('REGRESSION: a notes-only save does not blank the stored answer', async () => {
      prisma.assignment_submissions.findUnique.mockResolvedValue({
        id: 'sub-1',
        status: 'draft',
        updated_at: new Date('2026-08-20T10:00:00.000Z'),
        graded_at: null,
      });
      prisma.assignment_submissions.updateMany.mockResolvedValue({ count: 1 });

      await saveStudentAssignmentDraft(prisma, {
        assignmentId: ASG_ID,
        tenantId: TENANT,
        dto: { submission_notes: 'ran out of time' },
        userId: STUDENT_USER,
      });

      const data =
        prisma.assignment_submissions.updateMany.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('submission_text');
      expect(data.submission_notes).toBe('ran out of time');
    });

    it('an EXPLICIT empty string still clears the answer', async () => {
      // "Delete what I wrote" is a real intent and is distinguishable from
      // "I sent nothing".
      prisma.assignment_submissions.findUnique.mockResolvedValue({
        id: 'sub-1',
        status: 'draft',
        updated_at: new Date('2026-08-20T10:00:00.000Z'),
        graded_at: null,
      });
      prisma.assignment_submissions.updateMany.mockResolvedValue({ count: 1 });

      await saveStudentAssignmentDraft(prisma, {
        assignmentId: ASG_ID,
        tenantId: TENANT,
        dto: { text_content: '' },
        userId: STUDENT_USER,
      });

      expect(
        prisma.assignment_submissions.updateMany.mock.calls[0][0].data
          .submission_text,
      ).toBe('');
    });
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  it('FR-007 / FR-006: the legacy single-row submit path cannot overwrite a versioned attempt: a model assignment is not found there', async () => {
    const prisma: any = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'a1',
          class_id: 'c1',
          due_date: null,
          is_published: true,
          allow_late_submission: false,
          anchor_kind: 'class_subject',
        }),
      },
      assignment_submissions: {
        findFirst: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
        upsert: jest.fn(),
      },
      student_enrollments: { findFirst: jest.fn() },
    };
    await expect(
      submitStudentAssignment(prisma, {
        assignmentId: 'a1',
        tenantId: 't1',
        userId: 'u-student',
        dto: { text_content: 'overwrite attempt' } as never,
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.upsert).not.toHaveBeenCalled();
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy', async () => {
    // The legacy single-row submit cannot take a composite for a versioned assignment: it is
    // not found there and nothing is written.
    const prisma: any = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'asg-1',
          class_id: 'cl1',
          due_date: null,
          is_published: true,
          allow_late_submission: false,
          anchor_kind: 'class_subject',
        }),
      },
      assignment_submissions: {
        findFirst: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
        upsert: jest.fn(),
      },
      student_enrollments: { findFirst: jest.fn() },
    };
    await expect(
      submitStudentAssignment(prisma, {
        assignmentId: 'asg-1',
        tenantId: 'tenant-1',
        userId: 'u-student',
        dto: {
          text_content: 'essay',
          file_urls: ['https://example.org/f.pdf'],
        } as never,
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    // The versioned submit denies text + file + link, empty and wrong-type payloads before
    // attempt commit and keeps the draft.
    await scenario0640();
  });
});
