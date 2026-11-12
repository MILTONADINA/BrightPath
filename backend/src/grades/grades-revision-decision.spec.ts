import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { decideGradeRevision } from './grades-revision-decision.helper';

const base = {
  id: 'r1',
  tenant_id: 't1',
  grade_id: 'g1',
  organization_id: 'org-A',
  action: 'CORRECT',
  status: 'PENDING',
  requested_by: 'teacher1',
  decided_by: null as string | null,
  decided_at: null,
  prior_marks_obtained: 70,
  prior_max_marks: 100,
  prior_letter_grade: 'B',
  prior_remarks: null,
  new_marks_obtained: 80,
  new_max_marks: 100,
  new_letter_grade: 'A',
  new_remarks: null,
  reason: 'transcription error',
  client_key: 'k',
};
const gradeRow = {
  id: 'g1',
  assessment_id: 'a1',
  marks_obtained: 70,
  max_marks: 100,
  letter_grade: 'B',
  remarks: null,
  verified_at: new Date('2026-10-01T10:00:00Z'),
  deleted_at: null,
  entered_by: 'teacher1',
  class_sections: { classes: { organization_id: 'org-A' }, programs: null },
};

function setup(
  opts: {
    revision?: Record<string, unknown> | null;
    reloaded?: Record<string, unknown>;
    roleRows?: Array<{ role: string; organization_id: string | null }>;
    gradeUpdateCount?: number;
    claimCount?: number;
    grade?: Record<string, unknown> | null;
    assessment?: { status: string | null; max_marks: number };
  } = {},
) {
  const revision = opts.revision === undefined ? base : opts.revision;
  // The assessment row the decision takes FOR UPDATE inside the transaction.
  const lockedAssessment = [
    {
      id: 'a1',
      status: opts.assessment?.status ?? 'draft',
      max_marks: opts.assessment?.max_marks ?? 100,
      // FR-006: the exact maximum is the lock's authority.
      max_marks_exact: String(opts.assessment?.max_marks ?? 100),
    },
  ];
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue(lockedAssessment),
    grade_revisions: {
      updateMany: jest.fn().mockResolvedValue({ count: opts.claimCount ?? 1 }),
    },
    grades: {
      updateMany: jest
        .fn()
        .mockResolvedValue({ count: opts.gradeUpdateCount ?? 1 }),
    },
  };
  const db = {
    grades: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.grade === undefined ? gradeRow : opts.grade),
    },
    grade_revisions: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(revision)
        .mockResolvedValue(opts.reloaded ?? revision),
      updateMany: tx.grade_revisions.updateMany,
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.roleRows ?? [{ role: 'principal', organization_id: 'org-A' }],
        ),
    },
    $transaction: jest.fn(async (fn: (c: unknown) => unknown) => fn(tx)),
  };
  const audit = { log: jest.fn() };
  return {
    db,
    prisma: db as never,
    tx,
    audit: audit as never,
    auditLog: audit.log,
  };
}

const APPROVE = 'APPROVE' as const;
const REJECT = 'REJECT' as const;

describe('decideGradeRevision (BP-GRADE-APPROVE-001 separation; applies BP-GRADE-CORRECT-001 / WITHDRAW-001)', () => {
  it('positive: an approver in the grade school applies the correction under a prior-value CAS', async () => {
    const approved = { ...base, status: 'APPROVED', decided_by: 'principal1' };
    const s = setup({ reloaded: approved });
    const row = await decideGradeRevision(s.prisma, s.audit, {
      gradeId: 'g1',
      revisionId: 'r1',
      tenantId: 't1',
      userId: 'principal1',
      decision: APPROVE,
    });
    expect(row).toMatchObject({ status: 'APPROVED', decided_by: 'principal1' });
    expect(s.tx.grade_revisions.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'r1', tenant_id: 't1', grade_id: 'g1', status: 'PENDING' },
      data: { status: 'APPROVED', decided_by: 'principal1' },
    });
    const g = s.tx.grades.updateMany.mock.calls[0][0];
    expect(g.where).toMatchObject({
      id: 'g1',
      tenant_id: 't1',
      deleted_at: null,
      verified_at: { not: null },
      marks_obtained: 70,
      max_marks: 100,
      letter_grade: 'B',
      remarks: null,
    });
    expect(g.data).toMatchObject({
      marks_obtained: 80,
      letter_grade: 'A',
      max_marks: 100,
    });
    expect(g.data.deleted_at).toBeUndefined();
  });

  it('positive: an approved WITHDRAW removes the grade from the current view (deleted_at) and keeps the row', async () => {
    const withdraw = {
      ...base,
      action: 'WITHDRAW',
      new_marks_obtained: null,
      new_max_marks: null,
      new_letter_grade: null,
    };
    const s = setup({
      revision: withdraw,
      reloaded: { ...withdraw, status: 'APPROVED', decided_by: 'principal1' },
    });
    await decideGradeRevision(s.prisma, s.audit, {
      gradeId: 'g1',
      revisionId: 'r1',
      tenantId: 't1',
      userId: 'principal1',
      decision: APPROVE,
    });
    const g = s.tx.grades.updateMany.mock.calls[0][0];
    expect(g.data.deleted_at).toBeInstanceOf(Date);
    expect(g.data.withdrawn_at).toBeInstanceOf(Date);
    expect(g.data.marks_obtained).toBeUndefined();
    expect(s.tx.grades.updateMany.mock.calls.length).toBe(1);
  });

  it('negative (mutation target): the requester cannot approve their own revision (403)', async () => {
    const s = setup({ revision: { ...base, requested_by: 'principal1' } });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'principal1',
        decision: APPROVE,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(s.tx.grade_revisions.updateMany).not.toHaveBeenCalled();
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('negative: a teacher (not an approver role) cannot approve (403)', async () => {
    const s = setup({
      roleRows: [{ role: 'teacher', organization_id: 'org-A' }],
    });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'teacher2',
        decision: APPROVE,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it("negative: a principal of ANOTHER school cannot approve this school's grade (403)", async () => {
    const s = setup({
      roleRows: [{ role: 'principal', organization_id: 'org-B' }],
    });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'principal2',
        decision: APPROVE,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('negative: cross-tenant revision id is not found (404) and the lookup is tenant-scoped', async () => {
    const s = setup({ revision: null });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't-other',
        userId: 'principal1',
        decision: APPROVE,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(s.db.grade_revisions.findFirst.mock.calls[0][0].where).toMatchObject(
      {
        id: 'r1',
        tenant_id: 't-other',
      },
    );
  });

  it('stale: the grade changed after the request, so the approval is refused (409) and the claim rolls back', async () => {
    const s = setup({ gradeUpdateCount: 0 });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'principal1',
        decision: APPROVE,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(s.tx.grade_revisions.updateMany).toHaveBeenCalledTimes(1);
    expect(s.auditLog).not.toHaveBeenCalled();
  });

  it('SCOPE-1: approving a correction to a released assessment is refused (GRADE_LOCKED) and applies nothing', async () => {
    const s = setup({ assessment: { status: 'released', max_marks: 100 } });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'principal1',
        decision: APPROVE,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_LOCKED });
    expect(s.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('SCOPE-1: approving a withdrawal of a grade in a released assessment is refused (GRADE_LOCKED)', async () => {
    const withdraw = {
      ...base,
      action: 'WITHDRAW',
      new_marks_obtained: null,
      new_max_marks: null,
      new_letter_grade: null,
    };
    const s = setup({
      revision: withdraw,
      assessment: { status: 'released', max_marks: 100 },
    });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'principal1',
        decision: APPROVE,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_LOCKED });
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('SCOPE-2: approval is refused (409) when the assessment max changed after the correction was requested', async () => {
    // The CORRECT revision stored new_max_marks = 100 at request time; the
    // assessment now has max 50. Applying would write a stale maximum.
    const s = setup({ assessment: { status: 'draft', max_marks: 50 } });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'principal1',
        decision: APPROVE,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('idempotent: a replay of the same approval by the same approver returns the stored outcome, applying nothing', async () => {
    const approved = { ...base, status: 'APPROVED', decided_by: 'principal1' };
    const s = setup({ revision: approved });
    const row = await decideGradeRevision(s.prisma, s.audit, {
      gradeId: 'g1',
      revisionId: 'r1',
      tenantId: 't1',
      userId: 'principal1',
      decision: APPROVE,
    });
    expect(row).toBe(approved);
    expect(s.db.$transaction).not.toHaveBeenCalled();
  });

  it('a different approver cannot re-decide an already decided revision (409)', async () => {
    const approved = { ...base, status: 'APPROVED', decided_by: 'principal1' };
    const s = setup({ revision: approved });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'admin9',
        decision: REJECT,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('a concurrent decision that wins the claim makes this one a 409 and applies nothing', async () => {
    const s = setup({ claimCount: 0 });
    await expect(
      decideGradeRevision(s.prisma, s.audit, {
        gradeId: 'g1',
        revisionId: 'r1',
        tenantId: 't1',
        userId: 'principal1',
        decision: APPROVE,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });

  it('reject: records REJECTED and leaves the grade untouched', async () => {
    const rejected = { ...base, status: 'REJECTED', decided_by: 'principal1' };
    const s = setup({ reloaded: rejected });
    const row = await decideGradeRevision(s.prisma, s.audit, {
      gradeId: 'g1',
      revisionId: 'r1',
      tenantId: 't1',
      userId: 'principal1',
      decision: REJECT,
    });
    expect(row).toMatchObject({ status: 'REJECTED' });
    expect(s.tx.grades.updateMany).not.toHaveBeenCalled();
  });
});
