import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AcademicStandingAppealService } from './academic-standing-appeal.service';
import { assertCurrentStaffAtStudentSchool } from './transcript-student-scope.helper';
import {
  admitFiling,
  reviewerConflicts,
} from './academic-standing-appeal.helper';

jest.mock('./transcript-student-scope.helper', () => ({
  assertCurrentStaffAtStudentSchool: jest.fn(),
}));
jest.mock('./academic-standing-appeal.helper', () => ({
  admitFiling: jest.fn(),
  reviewerConflicts: jest.fn(),
}));

const T = 't1';
const caller = { userId: 'u1' } as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const fileDto = (over: Record<string, unknown> = {}) =>
  ({ intent_id: 'i1', ...over }) as never;
const decideDto = {
  intent_id: 'o1',
  outcome: 'upheld',
  reason: 'evidence',
} as never;
const m = (f: unknown) => f as jest.Mock;

function setup() {
  const tx = { academic_standing_appeals: { create: jest.fn() } };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    academic_standing_decisions: { findFirst: jest.fn() },
    academic_standing_appeals: { findFirst: jest.fn() },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tx,
    prisma,
    audit,
    svc: new AcademicStandingAppealService(prisma as never, audit as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  m(assertCurrentStaffAtStudentSchool).mockResolvedValue(undefined);
  m(admitFiling).mockReturnValue({ admitted: true, filedAfterDeadline: false });
  m(reviewerConflicts).mockReturnValue(false);
});

describe('file', () => {
  const decision = {
    student_id: 'stu1',
    appeal_deadline: new Date('2026-02-01'),
    decided_by: 'decider',
  };

  it('is not found for an unknown decision in this tenant', async () => {
    const { prisma, svc } = setup();
    prisma.academic_standing_decisions.findFirst.mockResolvedValue(null);
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.academic_standing_decisions.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'd1', tenant_id: T });
    expect(assertCurrentStaffAtStudentSchool).not.toHaveBeenCalled();
  });

  it('requires current staff at the learner school before anything else', async () => {
    const { prisma, svc } = setup();
    prisma.academic_standing_decisions.findFirst.mockResolvedValue(decision);
    m(assertCurrentStaffAtStudentSchool).mockRejectedValue(
      new NotFoundException(),
    );
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(assertCurrentStaffAtStudentSchool).toHaveBeenCalledWith(
      prisma,
      T,
      caller,
      'stu1',
    );
    expect(prisma.academic_standing_appeals.findFirst).not.toHaveBeenCalled();
  });

  it('replays the same filing and refuses an intent used for another decision or an outcome', async () => {
    const { prisma, svc } = setup();
    prisma.academic_standing_decisions.findFirst.mockResolvedValue(decision);
    const replay = { kind: 'filed', decision_id: 'd1' };
    prisma.academic_standing_appeals.findFirst.mockResolvedValue(replay);
    await expect(svc.file(T, caller, 'd1', fileDto())).resolves.toBe(replay);
    prisma.academic_standing_appeals.findFirst.mockResolvedValue({
      kind: 'filed',
      decision_id: 'other',
    });
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toThrow(
      'different appeal',
    );
    prisma.academic_standing_appeals.findFirst.mockResolvedValue({
      kind: 'outcome',
      decision_id: 'd1',
    });
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('maps refused admissions: an approved-by-decider exception conflicts, any other code is unprocessable', async () => {
    const { prisma, svc } = setup();
    prisma.academic_standing_decisions.findFirst.mockResolvedValue(decision);
    prisma.academic_standing_appeals.findFirst.mockResolvedValue(null);
    m(admitFiling).mockReturnValue({
      admitted: false,
      code: 'APPEAL.EXCEPTION.CONFLICT',
    });
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toMatchObject({
      response: { code: 'APPEAL.EXCEPTION.CONFLICT' },
    });
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toBeInstanceOf(
      ConflictException,
    );
    m(admitFiling).mockReturnValue({
      admitted: false,
      code: 'APPEAL.DEADLINE.PASSED',
    });
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(admitFiling.mock.calls[0][0]).toMatchObject({
      appealDeadline: decision.appeal_deadline,
      exceptionReason: null,
      filerId: 'u1',
      deciderId: 'decider',
    });
  });

  it('files on time (no exception stored) or late with the exception reason, and audits', async () => {
    const { prisma, tx, audit, svc } = setup();
    prisma.academic_standing_decisions.findFirst.mockResolvedValue(decision);
    prisma.academic_standing_appeals.findFirst.mockResolvedValue(null);
    tx.academic_standing_appeals.create.mockResolvedValue({ id: 'a1' });
    await expect(
      svc.file(
        T,
        caller,
        'd1',
        fileDto({ deadline_exception_reason: 'illness' }),
      ),
    ).resolves.toEqual({ id: 'a1' });
    expect(
      tx.academic_standing_appeals.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'filed',
      filed_after_deadline: false,
      deadline_exception_reason: null,
      actor_id: 'u1',
      decision_id: 'd1',
      student_id: 'stu1',
    });
    m(admitFiling).mockReturnValue({
      admitted: true,
      filedAfterDeadline: true,
    });
    await svc.file(
      T,
      caller,
      'd1',
      fileDto({ deadline_exception_reason: 'illness' }),
    );
    expect(
      tx.academic_standing_appeals.create.mock.calls[1][0].data,
    ).toMatchObject({
      filed_after_deadline: true,
      deadline_exception_reason: 'illness',
    });
    await svc.file(T, caller, 'd1', fileDto());
    expect(
      tx.academic_standing_appeals.create.mock.calls[2][0].data
        .deadline_exception_reason,
    ).toBeNull();
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      resourceType: 'AcademicStandingAppeal',
      resourceId: 'a1',
      changes: { decision_id: 'd1', filed_after_deadline: false },
    });
  });

  it('maps a unique race to a conflict and rethrows other errors', async () => {
    const { prisma, tx, svc } = setup();
    prisma.academic_standing_decisions.findFirst.mockResolvedValue(decision);
    prisma.academic_standing_appeals.findFirst.mockResolvedValue(null);
    tx.academic_standing_appeals.create.mockRejectedValue(unique());
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toThrow(
      'already filed for this standing decision',
    );
    tx.academic_standing_appeals.create.mockRejectedValue(new Error('boom'));
    await expect(svc.file(T, caller, 'd1', fileDto())).rejects.toThrow('boom');
  });
});

describe('decide', () => {
  const filing = { student_id: 'stu1', decision_id: 'd1', actor_id: 'filer' };
  const prime = (p: any) => {
    p.academic_standing_appeals.findFirst
      .mockResolvedValueOnce(filing)
      .mockResolvedValueOnce(null);
    p.academic_standing_decisions.findFirst.mockResolvedValue({
      decided_by: 'decider',
    });
  };

  it('is not found for an unknown filing (only kind=filed rows qualify)', async () => {
    const { prisma, svc } = setup();
    prisma.academic_standing_appeals.findFirst.mockResolvedValue(null);
    await expect(svc.decide(T, caller, 'a1', decideDto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.academic_standing_appeals.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'a1', tenant_id: T, kind: 'filed' });
  });

  it('replays the same outcome intent and refuses it for another appeal or a filing', async () => {
    const { prisma, svc } = setup();
    const replay = { kind: 'outcome', appeal_id: 'a1' };
    prisma.academic_standing_appeals.findFirst
      .mockResolvedValueOnce(filing)
      .mockResolvedValueOnce(replay);
    await expect(svc.decide(T, caller, 'a1', decideDto)).resolves.toBe(replay);
    prisma.academic_standing_appeals.findFirst
      .mockResolvedValueOnce(filing)
      .mockResolvedValueOnce({ kind: 'outcome', appeal_id: 'zzz' });
    await expect(svc.decide(T, caller, 'a1', decideDto)).rejects.toThrow(
      'different appeal outcome',
    );
    prisma.academic_standing_appeals.findFirst
      .mockResolvedValueOnce(filing)
      .mockResolvedValueOnce({ kind: 'filed', appeal_id: 'a1' });
    await expect(svc.decide(T, caller, 'a1', decideDto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('is not found when the standing decision is gone and refuses a conflicted reviewer', async () => {
    const { prisma, svc } = setup();
    prisma.academic_standing_appeals.findFirst
      .mockResolvedValueOnce(filing)
      .mockResolvedValueOnce(null);
    prisma.academic_standing_decisions.findFirst.mockResolvedValue(null);
    await expect(svc.decide(T, caller, 'a1', decideDto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    prime(prisma);
    m(reviewerConflicts).mockReturnValue(true);
    await expect(svc.decide(T, caller, 'a1', decideDto)).rejects.toMatchObject({
      response: { code: 'APPEAL.REVIEWER.CONFLICT' },
    });
    expect(reviewerConflicts).toHaveBeenCalledWith({
      reviewerId: 'u1',
      filerId: 'filer',
      deciderId: 'decider',
    });
  });

  it('records one immutable outcome with an audit row; a unique race is a conflict', async () => {
    const { prisma, tx, audit, svc } = setup();
    prime(prisma);
    tx.academic_standing_appeals.create.mockResolvedValue({ id: 'out1' });
    await expect(svc.decide(T, caller, 'a1', decideDto)).resolves.toEqual({
      id: 'out1',
    });
    expect(
      tx.academic_standing_appeals.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'outcome',
      appeal_id: 'a1',
      outcome: 'upheld',
      reason: 'evidence',
      actor_id: 'u1',
    });
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      resourceType: 'AcademicStandingAppealOutcome',
      changes: { appeal_id: 'a1', outcome: 'upheld' },
    });
    prime(prisma);
    tx.academic_standing_appeals.create.mockRejectedValue(unique());
    await expect(svc.decide(T, caller, 'a1', decideDto)).rejects.toThrow(
      'outcomes are immutable',
    );
    prime(prisma);
    tx.academic_standing_appeals.create.mockRejectedValue(new Error('boom'));
    await expect(svc.decide(T, caller, 'a1', decideDto)).rejects.toThrow(
      'boom',
    );
  });
});
