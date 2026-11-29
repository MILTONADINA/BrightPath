import {
  ConflictException,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GradesRevisionService } from './grades-revision.service';

// The BP-GRADE-CORRECT-001 / BP-GRADE-WITHDRAW-001 grant is held here; it is
// proven against a predicate-applying fake in
// grades-write-authority.FR-004.spec.ts. This suite pins the revision rules.
jest.mock('./grades-write-authority.helper', () => ({
  assertGradeRevisionRequestable: jest.fn().mockResolvedValue(undefined),
}));

const IDEMPOTENCY_UUID = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const grade = (over: Record<string, unknown> = {}) => ({
  id: 'g1',
  assessment_id: 'a1',
  marks_obtained: 70,
  max_marks: 100,
  letter_grade: 'B',
  remarks: null,
  verified_at: new Date('2026-10-01T10:00:00Z'),
  deleted_at: null,
  entered_by: 'teacher1',
  class_sections: {
    classes: { organization_id: 'org-A' },
    programs: null,
  },
  ...over,
});

function setup(
  opts: {
    grade?: ReturnType<typeof grade> | null;
    replay?: Record<string, unknown> | null;
    roleRows?: Array<{ role: string; organization_id: string | null }>;
    create?: jest.Mock;
  } = {},
) {
  const prisma = {
    grades: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.grade === undefined ? grade() : opts.grade),
    },
    grade_revisions: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create:
        opts.create ??
        jest.fn().mockResolvedValue({ id: 'r1', status: 'PENDING' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    assessments: { findFirst: jest.fn().mockResolvedValue({ max_marks: 100 }) },
    user_roles: { findMany: jest.fn().mockResolvedValue(opts.roleRows ?? []) },
  };
  const audit = { log: jest.fn() };
  const ownership = { assertCanMutate: jest.fn().mockResolvedValue(undefined) };
  const service = new GradesRevisionService(
    prisma as never,
    audit as never,
    ownership as never,
  );
  return { service, prisma, audit, ownership };
}

const correct = {
  action: 'CORRECT' as const,
  client_key: IDEMPOTENCY_UUID,
  reason: '  transcription error on script 14  ',
  marks_obtained: 80,
  letter_grade: 'A',
};

describe('GradesRevisionService.requestRevision (BP-GRADE-CORRECT-001 / BP-GRADE-WITHDRAW-001)', () => {
  it('positive: records a PENDING CORRECT with the prior snapshot, trimmed reason and audit', async () => {
    const { service, prisma, audit } = setup();
    const row = await service.requestRevision('g1', 't1', correct, 'teacher1', [
      'teacher',
    ]);
    expect(row).toMatchObject({ id: 'r1', status: 'PENDING' });
    const data = prisma.grade_revisions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-A',
      grade_id: 'g1',
      action: 'CORRECT',
      prior_marks_obtained: 70,
      prior_max_marks: 100,
      prior_letter_grade: 'B',
      new_marks_obtained: 80,
      new_letter_grade: 'A',
      reason: 'transcription error on script 14',
      client_key: IDEMPOTENCY_UUID,
      requested_by: 'teacher1',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't1',
        resourceType: 'Grade',
        changes: expect.objectContaining({
          operation: 'revision-requested',
          action: 'CORRECT',
        }),
      }),
    );
  });

  it('positive: WITHDRAW records the snapshot with no new value', async () => {
    const { service, prisma } = setup();
    await service.requestRevision(
      'g1',
      't1',
      {
        action: 'WITHDRAW',
        client_key: IDEMPOTENCY_UUID,
        reason: 'entered against wrong student',
      },
      'teacher1',
      ['teacher'],
    );
    const data = prisma.grade_revisions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      action: 'WITHDRAW',
      new_marks_obtained: null,
      new_letter_grade: null,
    });
    expect(data.prior_marks_obtained).toBe(70);
  });

  it('idempotent: a retry with the same client key returns the original revision and writes nothing', async () => {
    const existing = {
      id: 'r1',
      grade_id: 'g1',
      action: 'CORRECT',
      status: 'PENDING',
    };
    const { service, prisma, ownership } = setup({ replay: existing });
    await expect(
      service.requestRevision('g1', 't1', correct, 'teacher1', ['teacher']),
    ).resolves.toBe(existing);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
    expect(ownership.assertCanMutate).not.toHaveBeenCalled();
  });

  it('idempotent: the same client key reused for another grade or action is refused (409)', async () => {
    const existing = {
      id: 'r1',
      grade_id: 'g9',
      action: 'CORRECT',
      status: 'PENDING',
    };
    const { service, prisma } = setup({ replay: existing });
    await expect(
      service.requestRevision('g1', 't1', correct, 'teacher1', ['teacher']),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });

  it('cross-tenant: a grade outside the caller tenant is not found and nothing is written', async () => {
    const { service, prisma } = setup({ grade: null });
    await expect(
      service.requestRevision('g1', 't-other', correct, 'teacher1', [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.grades.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'g1',
      tenant_id: 't-other',
    });
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });

  it('withdrawn grade cannot be revised again (not found, as for the live read path)', async () => {
    const { service, prisma } = setup({
      grade: grade({ deleted_at: new Date() }),
    });
    await expect(
      service.requestRevision('g1', 't1', correct, 'teacher1', ['teacher']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });

  it('unpublished grade cannot be corrected or withdrawn (409)', async () => {
    const { service, prisma } = setup({ grade: grade({ verified_at: null }) });
    await expect(
      service.requestRevision('g1', 't1', correct, 'teacher1', ['teacher']),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });

  it('a second open revision for the same grade is refused (partial unique index, P2002)', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '7.10.0',
      },
    );
    const { service } = setup({ create: jest.fn().mockRejectedValue(p2002) });
    await expect(
      service.requestRevision('g1', 't1', correct, 'teacher1', ['teacher']),
    ).rejects.toThrow('already pending for this grade');
  });

  it('a whitespace-only reason is refused before any write', async () => {
    const { service, prisma } = setup();
    await expect(
      service.requestRevision(
        'g1',
        't1',
        { ...correct, reason: '    ' },
        'teacher1',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });

  it('a CORRECT with no changed value is refused (400)', async () => {
    const { service, prisma } = setup();
    await expect(
      service.requestRevision(
        'g1',
        't1',
        {
          action: 'CORRECT',
          client_key: IDEMPOTENCY_UUID,
          reason: 'nothing changed',
        },
        'teacher1',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });

  it('ownership denial (a teacher who did not enter the grade) propagates and writes nothing', async () => {
    const { service, prisma, ownership } = setup();
    ownership.assertCanMutate.mockRejectedValue(
      new ForbiddenException('You can only modify grades you entered'),
    );
    await expect(
      service.requestRevision('g1', 't1', correct, 'teacher2', ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.grade_revisions.create).not.toHaveBeenCalled();
  });
});

describe('GradesRevisionService.listRevisions (history stays readable, staff only, school-scoped)', () => {
  it('positive: an approver-role holder in the grade school lists history, capped at 100', async () => {
    const { service, prisma } = setup({
      roleRows: [{ role: 'principal', organization_id: 'org-A' }],
    });
    await service.listRevisions('g1', 't1', 'principal1', { limit: 500 });
    const args = prisma.grade_revisions.findMany.mock.calls[0][0];
    expect(args.take).toBe(100);
    expect(args.where).toMatchObject({
      tenant_id: 't1',
      grade_id: 'g1',
      organization_id: 'org-A',
    });
  });

  it('wrong role: a teacher is denied history (403)', async () => {
    const { service, prisma } = setup({
      roleRows: [{ role: 'teacher', organization_id: 'org-A' }],
    });
    await expect(
      service.listRevisions('g1', 't1', 'teacher1', {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.grade_revisions.findMany).not.toHaveBeenCalled();
  });

  it('cross-school: a principal of another school is denied (403)', async () => {
    const { service, prisma } = setup({
      roleRows: [{ role: 'principal', organization_id: 'org-B' }],
    });
    await expect(
      service.listRevisions('g1', 't1', 'principal2', {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.grade_revisions.findMany).not.toHaveBeenCalled();
  });
});
