import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TranscriptRecognitionService } from './transcript-recognition.service';
import { transcriptStudentSchoolWhere } from './transcript-student-scope.helper';

jest.mock('./transcript-student-scope.helper', () => ({
  transcriptStudentSchoolWhere: jest.fn(),
}));

const T = 'tenant-1';
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const decision = (over: Record<string, unknown> = {}) =>
  ({
    student_id: 'stu-1',
    award_code: 'DEAN',
    status: 'granted',
    consent: 'given',
    intent_id: 'i1',
    ...over,
  }) as never;
const policy = (over: Record<string, unknown> = {}) =>
  ({
    issuer_id: 'iss-1',
    intent_id: 'p1',
    disclosed_recognition_fields: ['award_code'],
    ...over,
  }) as never;

function setup() {
  const tx = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
    transcript_award_decisions: { findFirst: jest.fn(), create: jest.fn() },
    transcript_disclosure_policies: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    transcript_award_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    transcript_disclosure_policies: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tx,
    prisma,
    audit,
    svc: new TranscriptRecognitionService(prisma as never, audit as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (transcriptStudentSchoolWhere as jest.Mock).mockResolvedValue({
    tenant_id: T,
    organization_id: { in: ['s1'] },
  });
});

describe('recordAwardDecision', () => {
  it('records within the caller schools and audits on the same transaction', async () => {
    const { tx, audit, svc } = setup();
    tx.transcript_award_decisions.create.mockResolvedValue({ id: 'd1' });
    await expect(svc.recordAwardDecision(T, 'u1', decision())).resolves.toEqual(
      { id: 'd1' },
    );
    expect(tx.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 'stu-1',
      tenant_id: T,
      organization_id: { in: ['s1'] },
    });
    expect(
      tx.transcript_award_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      student_id: 'stu-1',
      award_code: 'DEAN',
      status: 'granted',
      consent: 'given',
      recorded_by: 'u1',
      corrects_decision_id: null,
    });
    expect(audit.logAwait.mock.calls[0][1]).toEqual({ tx });
  });

  it('is not found for a learner outside the caller schools', async () => {
    const { tx, svc } = setup();
    tx.students.findFirst.mockResolvedValue(null);
    await expect(
      svc.recordAwardDecision(T, 'u1', decision()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.transcript_award_decisions.create).not.toHaveBeenCalled();
  });

  it('a correction must reference the same learner and award in this tenant', async () => {
    const { tx, svc } = setup();
    tx.transcript_award_decisions.findFirst.mockResolvedValue(null);
    await expect(
      svc.recordAwardDecision(
        T,
        'u1',
        decision({ corrects_decision_id: 'old' }),
      ),
    ).rejects.toThrow('Corrected award decision not found');
    expect(
      tx.transcript_award_decisions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'old',
      tenant_id: T,
      student_id: 'stu-1',
      award_code: 'DEAN',
    });
    tx.transcript_award_decisions.findFirst.mockResolvedValue({ id: 'old' });
    tx.transcript_award_decisions.create.mockResolvedValue({ id: 'd2' });
    await svc.recordAwardDecision(
      T,
      'u1',
      decision({ corrects_decision_id: 'old' }),
    );
    expect(
      tx.transcript_award_decisions.create.mock.calls[0][0].data
        .corrects_decision_id,
    ).toBe('old');
  });

  it('replays an identical intent without writing and conflicts on any differing field', async () => {
    const { prisma, svc } = setup();
    const same = {
      student_id: 'stu-1',
      award_code: 'DEAN',
      status: 'granted',
      consent: 'given',
    };
    prisma.transcript_award_decisions.findFirst.mockResolvedValue(same);
    await expect(svc.recordAwardDecision(T, 'u1', decision())).resolves.toBe(
      same,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    for (const diff of [
      { student_id: 'x' },
      { award_code: 'x' },
      { status: 'x' },
      { consent: 'x' },
      { corrects_decision_id: 'c' },
    ]) {
      prisma.transcript_award_decisions.findFirst.mockResolvedValue({
        ...same,
        ...diff,
      });
      await expect(
        svc.recordAwardDecision(T, 'u1', decision()),
      ).rejects.toBeInstanceOf(ConflictException);
    }
  });

  it('handles a unique race: replay, mismatch, lost intent; other errors rethrow', async () => {
    const { tx, prisma, svc } = setup();
    tx.transcript_award_decisions.create.mockRejectedValue(unique());
    const same = {
      student_id: 'stu-1',
      award_code: 'DEAN',
      status: 'granted',
      consent: 'given',
    };
    prisma.transcript_award_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(same);
    await expect(svc.recordAwardDecision(T, 'u1', decision())).resolves.toBe(
      same,
    );
    prisma.transcript_award_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...same, status: 'x' });
    await expect(
      svc.recordAwardDecision(T, 'u1', decision()),
    ).rejects.toBeInstanceOf(ConflictException);
    prisma.transcript_award_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(svc.recordAwardDecision(T, 'u1', decision())).rejects.toThrow(
      'concurrent award decision',
    );
    tx.transcript_award_decisions.create.mockRejectedValue(new Error('boom'));
    await expect(svc.recordAwardDecision(T, 'u1', decision())).rejects.toThrow(
      'boom',
    );
  });
});

describe('approveDisclosurePolicy', () => {
  it('appends the next schema version with a copied field list and audit', async () => {
    const { tx, audit, svc } = setup();
    tx.transcript_disclosure_policies.findFirst.mockResolvedValue({
      schema_version: 2,
    });
    tx.transcript_disclosure_policies.create.mockResolvedValue({
      id: 'pol',
      schema_version: 3,
    });
    const dto = policy();
    await svc.approveDisclosurePolicy(T, 'u1', dto);
    const data = tx.transcript_disclosure_policies.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      issuer_id: 'iss-1',
      schema_version: 3,
      approved_by: 'u1',
      disclosed_recognition_fields: ['award_code'],
    });
    expect(data.disclosed_recognition_fields).not.toBe(
      (dto as any).disclosed_recognition_fields,
    );
    expect(audit.logAwait.mock.calls[0][0].changes).toEqual({
      issuer_id: 'iss-1',
      schema_version: 3,
      disclosed_recognition_fields: ['award_code'],
    });
  });

  it('starts at version 1', async () => {
    const { tx, svc } = setup();
    tx.transcript_disclosure_policies.create.mockResolvedValue({
      id: 'pol',
      schema_version: 1,
    });
    await svc.approveDisclosurePolicy(T, 'u1', policy());
    expect(
      tx.transcript_disclosure_policies.create.mock.calls[0][0].data
        .schema_version,
    ).toBe(1);
  });

  it('replays the same issuer intent and conflicts for another issuer', async () => {
    const { prisma, svc } = setup();
    const replay = { issuer_id: 'iss-1' };
    prisma.transcript_disclosure_policies.findFirst.mockResolvedValue(replay);
    await expect(svc.approveDisclosurePolicy(T, 'u1', policy())).resolves.toBe(
      replay,
    );
    await expect(
      svc.approveDisclosurePolicy(T, 'u1', policy({ issuer_id: 'iss-2' })),
    ).rejects.toThrow('different disclosure policy');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reports a lost version race and rethrows other errors', async () => {
    const { tx, svc } = setup();
    tx.transcript_disclosure_policies.create.mockRejectedValue(unique());
    await expect(
      svc.approveDisclosurePolicy(T, 'u1', policy()),
    ).rejects.toThrow('concurrent approval won');
    tx.transcript_disclosure_policies.create.mockRejectedValue(
      new Error('boom'),
    );
    await expect(
      svc.approveDisclosurePolicy(T, 'u1', policy()),
    ).rejects.toThrow('boom');
  });
});
