import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { UniversityResearchCorrectionService } from './university-research-correction.service';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { callerIsProjectStudent } from './university-research-submission.helper';
import { evaluateCorrectionResubmission } from './research-examination.helper';
import { correctionDigest } from './university-research-correction.helper';

jest.mock('./university-research-project-scope.helper', () => ({
  loadProjectForCaller: jest.fn(),
}));
jest.mock('./university-research-submission.helper', () => ({
  callerIsProjectStudent: jest.fn(),
}));
jest.mock('./research-examination.helper', () => ({
  ...jest.requireActual('./research-examination.helper'),
  evaluateCorrectionResubmission: jest.fn(),
}));

const ctx = { tenantId: 't1', userId: 'u1' } as never;
const project = {
  id: 'p1',
  tenantId: 't1',
  organizationId: 's1',
  studentId: 'stu1',
};
const dto = { intent_id: 'i1', base_version: 2, content_digest: 'cd' } as never;
const digest = correctionDigest('p1', dto);
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const cycle = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  project_id: 'p1',
  base_version: 2,
  resubmitted_version: 3,
  content_digest: 'cd',
  intent_id: 'i1',
  intent_digest: digest,
  created_at: new Date('2026-05-01T00:00:00Z'),
  ...over,
});

function setup() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    research_thesis_submissions: {
      findFirst: jest.fn().mockResolvedValue({ version: 2 }),
    },
    research_correction_cycles: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...tx,
    research_correction_cycles: { ...tx.research_correction_cycles },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    svc: new UniversityResearchCorrectionService(prisma as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadProjectForCaller as jest.Mock).mockResolvedValue(project);
  (callerIsProjectStudent as jest.Mock).mockResolvedValue(true);
  (evaluateCorrectionResubmission as jest.Mock).mockReturnValue({
    ok: true,
    status: 'new',
    resubmittedVersion: 3,
  });
});

describe('UniversityResearchCorrectionService.resubmit', () => {
  it('answers a committed intent before the transaction only for the project student, refusing a different request', async () => {
    const { prisma, svc } = setup();
    prisma.research_correction_cycles.findFirst.mockResolvedValue(cycle());
    await expect(svc.resubmit(ctx, 'p1', dto)).resolves.toMatchObject({
      id: 'c1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(
      prisma.research_correction_cycles.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', intent_id: 'i1' });
    prisma.research_correction_cycles.findFirst.mockResolvedValue(
      cycle({ intent_digest: 'other' }),
    );
    await expect(svc.resubmit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('writes a new cycle under the project lock with the verified next version and an audit row', async () => {
    const { tx, svc } = setup();
    tx.research_correction_cycles.create.mockResolvedValue(cycle());
    await expect(svc.resubmit(ctx, 'p1', dto)).resolves.toMatchObject({
      id: 'c1',
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(
      (evaluateCorrectionResubmission as jest.Mock).mock.calls[0][1],
    ).toEqual([2]);
    expect(
      (evaluateCorrectionResubmission as jest.Mock).mock.calls[0][2],
    ).toEqual({ intentId: 'i1', baseVersion: 2, authorityActive: true });
    expect(
      tx.research_correction_cycles.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      project_id: 'p1',
      base_version: 2,
      resubmitted_version: 3,
      content_digest: 'cd',
      submitted_by: 'u1',
      intent_digest: digest,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.correction.created',
      changes: { base_version: 2, resubmitted_version: 3 },
    });
  });

  it('a caller who is not the student has no authority: evaluated inactive and refused with an audited denial', async () => {
    const { tx, prisma, svc } = setup();
    (callerIsProjectStudent as jest.Mock).mockResolvedValue(false);
    (evaluateCorrectionResubmission as jest.Mock).mockReturnValue({
      ok: false,
      code: 'AUTHORITY_MISSING',
    });
    await expect(svc.resubmit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('AUTHORITY'),
    });
    expect(prisma.research_correction_cycles.findFirst).toHaveBeenCalledTimes(
      2,
    );
    expect(
      (evaluateCorrectionResubmission as jest.Mock).mock.calls[0][2]
        .authorityActive,
    ).toBe(false);
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.correction.denied',
      status: 'denied',
      changes: { code: 'AUTHORITY_MISSING' },
    });
    expect(tx.research_correction_cycles.create).not.toHaveBeenCalled();
  });

  it('starts from no submissions when none exist', async () => {
    const { tx, svc } = setup();
    tx.research_thesis_submissions.findFirst.mockResolvedValue(null);
    tx.research_correction_cycles.create.mockResolvedValue(cycle());
    await svc.resubmit(ctx, 'p1', dto);
    expect(
      (evaluateCorrectionResubmission as jest.Mock).mock.calls[0][1],
    ).toEqual([]);
  });

  it('a same-intent cycle with another digest is an intent conflict (non-student path, resolved inside the transaction)', async () => {
    const { tx, svc } = setup();
    (callerIsProjectStudent as jest.Mock).mockResolvedValue(false);
    tx.research_correction_cycles.findFirst
      .mockResolvedValueOnce(cycle({ intent_digest: 'other' }))
      .mockResolvedValueOnce(null);
    await expect(svc.resubmit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    expect(evaluateCorrectionResubmission).not.toHaveBeenCalled();
  });

  it('a replayed verdict returns the existing cycle without writing', async () => {
    const { tx, svc } = setup();
    (callerIsProjectStudent as jest.Mock).mockResolvedValue(false);
    const existing = cycle();
    tx.research_correction_cycles.findFirst
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(null);
    (evaluateCorrectionResubmission as jest.Mock).mockReturnValue({
      ok: true,
      status: 'replayed',
      resubmittedVersion: 3,
    });
    await expect(svc.resubmit(ctx, 'p1', dto)).resolves.toMatchObject({
      id: 'c1',
    });
    expect(tx.research_correction_cycles.create).not.toHaveBeenCalled();
  });

  it('maps a unique race to an intent conflict and rethrows other errors', async () => {
    const { tx, svc } = setup();
    tx.research_correction_cycles.create.mockRejectedValue(unique());
    await expect(svc.resubmit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    tx.research_correction_cycles.create.mockRejectedValue(new Error('boom'));
    await expect(svc.resubmit(ctx, 'p1', dto)).rejects.toThrow('boom');
  });
});
