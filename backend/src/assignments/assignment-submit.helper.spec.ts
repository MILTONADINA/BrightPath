import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  saveStudentAssignmentDraft,
  submitStudentAssignment,
} from './assignment-submit.helper';
import { atTimestampVersion } from '../common/timestamp-version';
import { LmsAssignmentAttemptService } from './journey/lms-assignment-attempt.service';
import { DisabledJourneyFileStatePort } from './journey/lms-assignment-file-state.port';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  STUDENT,
  TENANT as JOURNEY_TENANT,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
} from './journey/lms-assignment-journey.spec-helper';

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

  // The compare-and-set write machinery now serves the draft path only; the submit path
  // delegates to the one journey attempt service (Feature 64 FR-006).
  const submit = () =>
    saveStudentAssignmentDraft(prisma, {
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
          status: 'draft',
          submission_text: 'tagged answer',
        }),
      });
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

/** Feature 64 legacy cutover: POST /assignments/:id/submit delegates to the attempt service. */
describe('submitStudentAssignment (Feature 64 cutover)', () => {
  const committed = {
    replayed: false,
    body: {
      attemptId: ATTEMPT,
      attemptNo: 1,
      state: 'COMMITTED' as const,
      submitted: true,
      lateness: 'LATE',
      receiptAt: '2026-11-02T08:00:00.000Z',
    },
  };

  function legacyPrisma() {
    const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
      assignment_submissions: Record<string, jest.Mock>;
    };
    withAssignment(prisma);
    prisma.assignment_submissions = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'legacy-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    prisma.assignment_attempts.findFirst.mockResolvedValue({
      student_id: STUDENT,
      text_body: 'essay',
      receipt_at: new Date('2026-11-02T08:00:00Z'),
    });
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue({ classification: 'LATE' });
    return prisma;
  }

  it('passes intent, text and Idempotency-Key to the one attempt service', async () => {
    const prisma = legacyPrisma();
    const attempts = { submit: jest.fn().mockResolvedValue(committed) };
    await submitStudentAssignment(asPrisma(prisma), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: JOURNEY_TENANT,
      dto: { intent_id: INTENT, text_content: 'essay', submission_notes: 'note' },
      userId: LEARNER,
      idempotencyHeader: 'idem-key-123',
    });
    expect(attempts.submit).toHaveBeenCalledWith(
      JOURNEY_TENANT,
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'essay' },
      'idem-key-123',
    );
  });

  it('accepts late work even when allow_late_submission is false and routes it to review', async () => {
    const prisma = legacyPrisma();
    const attempts = { submit: jest.fn().mockResolvedValue(committed) };
    const out = await submitStudentAssignment(asPrisma(prisma), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: JOURNEY_TENANT,
      dto: { intent_id: INTENT, text_content: 'essay' },
      userId: LEARNER,
    });
    expect(out.body).toMatchObject({
      state: 'COMMITTED',
      lateness: 'LATE',
      review: 'REVIEW_REQUIRED',
      lateTreatment: 'none',
    });
  });

  it('dual-writes the legacy row with file_urls always empty and the tenant/student predicates', async () => {
    const prisma = legacyPrisma();
    const attempts = { submit: jest.fn().mockResolvedValue(committed) };
    await submitStudentAssignment(asPrisma(prisma), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: JOURNEY_TENANT,
      dto: { intent_id: INTENT, text_content: 'essay', submission_notes: 'note' },
      userId: LEARNER,
    });
    const attemptWhere = prisma.assignment_attempts.findFirst.mock.calls[0][0].where;
    expect(attemptWhere).toMatchObject({ id: ATTEMPT, tenant_id: JOURNEY_TENANT, state: 'COMMITTED' });
    expect(attemptWhere.organization_id).toBeDefined();
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: JOURNEY_TENANT,
      assignment_id: ASSIGNMENT,
      student_id: STUDENT,
      file_urls: [],
      status: 'late',
      submission_notes: 'note',
    });
  });

  it('never overwrites a graded legacy row on a replay', async () => {
    const prisma = legacyPrisma();
    prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 'legacy-1', status: 'graded' });
    const attempts = { submit: jest.fn().mockResolvedValue({ ...committed, replayed: true }) };
    const out = await submitStudentAssignment(asPrisma(prisma), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: JOURNEY_TENANT,
      dto: { intent_id: INTENT, text_content: 'essay' },
      userId: LEARNER,
    });
    expect(out.replayed).toBe(true);
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an unauthenticated caller before any attempt', async () => {
    const attempts = { submit: jest.fn() };
    await expect(
      submitStudentAssignment(asPrisma(legacyPrisma()), attempts, {
        assignmentId: ASSIGNMENT,
        tenantId: JOURNEY_TENANT,
        dto: { intent_id: INTENT },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(attempts.submit).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0654-001', () => {
  it('BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted', async () => {
    // Through the real attempt service: a lost commit answer is INDETERMINATE, the legacy
    // row is never projected as submitted, and the body says submitted: false.
    const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
      assignment_submissions: Record<string, jest.Mock>;
    };
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.assignment_submissions = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      updateMany: jest.fn(),
    };
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientUnknownRequestError('lost', { clientVersion: 'x' }),
    );
    const attempts = new LmsAssignmentAttemptService(
      asPrisma(prisma),
      new DisabledJourneyFileStatePort(),
    );
    const out = await submitStudentAssignment(asPrisma(prisma), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: JOURNEY_TENANT,
      dto: { intent_id: INTENT, text_content: 'essay' },
      userId: LEARNER,
    });
    expect(out.body).toMatchObject({ state: 'INDETERMINATE', submitted: false });
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();

    // A legacy draft (work saved, nothing submitted) stays a draft: saving never submits.
    const draftPrisma: any = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({ id: ASSIGNMENT, class_id: 'c', is_published: true }),
      },
      student_enrollments: { findFirst: jest.fn().mockResolvedValue({ id: 'e' }) },
      assignment_submissions: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'd', status: 'draft' }),
      },
    };
    const draft = await saveStudentAssignmentDraft(draftPrisma, {
      assignmentId: ASSIGNMENT,
      tenantId: JOURNEY_TENANT,
      dto: { text_content: 'work in progress' },
      userId: LEARNER,
    });
    expect(draft).toEqual({ id: 'd', status: 'draft' });
    expect(draftPrisma.assignment_submissions.create.mock.calls[0][0].data).not.toHaveProperty(
      'submitted_at',
    );
  });
});
