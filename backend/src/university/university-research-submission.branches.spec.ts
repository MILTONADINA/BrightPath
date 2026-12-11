import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { UniversityResearchSubmissionService } from './university-research-submission.service';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import {
  callerIsProjectStudent,
  submissionDigest,
} from './university-research-submission.helper';
import { evaluateThesisSubmission } from './research-examination.helper';

jest.mock('./university-research-project-scope.helper', () => ({
  loadProjectForCaller: jest.fn(),
}));
jest.mock('./university-research-submission.helper', () => ({
  ...jest.requireActual('./university-research-submission.helper'),
  callerIsProjectStudent: jest.fn(),
}));
jest.mock('./research-examination.helper', () => ({
  ...jest.requireActual('./research-examination.helper'),
  evaluateThesisSubmission: jest.fn(),
}));

const ctx = { tenantId: 't1', userId: 'u1' } as never;
const project = {
  id: 'p1',
  tenantId: 't1',
  organizationId: 's1',
  studentId: 'stu1',
};
const dto = { intent_id: 'i1', content_digest: 'cd1' } as never;
const digest = submissionDigest('p1', dto);
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const sub = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  project_id: 'p1',
  version: 1,
  receipt_id: 'rc1',
  created_at: new Date('2026-05-01T00:00:00Z'),
  content_digest: 'cd1',
  intent_id: 'i1',
  intent_digest: digest,
  ...over,
});

function setup() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    research_thesis_submissions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...auditFactsFake(),
    audit_logs: tx.audit_logs,
    research_thesis_submissions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    svc: new UniversityResearchSubmissionService(prisma as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadProjectForCaller as jest.Mock).mockResolvedValue(project);
  (callerIsProjectStudent as jest.Mock).mockResolvedValue(true);
  (evaluateThesisSubmission as jest.Mock).mockReturnValue({
    ok: true,
    status: 'new',
    version: 1,
    receiptId: 'rc1',
  });
});

describe('UniversityResearchSubmissionService.submit', () => {
  it('refuses anyone but the enrolled student, with an audited denial and no read of submissions', async () => {
    const { prisma, svc } = setup();
    (callerIsProjectStudent as jest.Mock).mockResolvedValue(false);
    await expect(svc.submit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('AUTHORITY'),
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.submission.denied',
      status: 'denied',
      changes: { code: 'AUTHORITY_MISSING' },
      school_id: 's1',
    });
    expect(prisma.research_thesis_submissions.findFirst).not.toHaveBeenCalled();
  });

  it('replays an identical committed submission and refuses another request under the intent', async () => {
    const { prisma, svc } = setup();
    prisma.research_thesis_submissions.findFirst.mockResolvedValue(sub());
    await expect(svc.submit(ctx, 'p1', dto)).resolves.toMatchObject({
      id: 's1',
      version: 1,
      receipt_id: 'rc1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.research_thesis_submissions.findFirst.mockResolvedValue(
      sub({ intent_digest: 'other' }),
    );
    await expect(svc.submit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('writes the next version under the project lock with a receipt and an audit row', async () => {
    const { tx, svc } = setup();
    tx.research_thesis_submissions.create.mockResolvedValue(
      sub({ version: 2, receipt_id: 'rc2' }),
    );
    (evaluateThesisSubmission as jest.Mock).mockReturnValue({
      ok: true,
      status: 'new',
      version: 2,
      receiptId: 'rc2',
    });
    await expect(svc.submit(ctx, 'p1', dto)).resolves.toMatchObject({
      version: 2,
      receipt_id: 'rc2',
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(
      tx.research_thesis_submissions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      project_id: 'p1',
      version: 2,
      content_digest: 'cd1',
      receipt_id: 'rc2',
      submitted_by: 'u1',
      intent_digest: digest,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.submission.created',
      changes: { version: 2 },
    });
  });

  it('feeds the known versions (same bytes, reused intent, latest) to the evaluator', async () => {
    const { tx, svc } = setup();
    const same = sub({ version: 1 });
    tx.research_thesis_submissions.findFirst
      .mockResolvedValueOnce(same)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        sub({
          version: 3,
          content_digest: 'cd3',
          intent_id: 'i3',
          receipt_id: 'rc3',
        }),
      );
    tx.research_thesis_submissions.create.mockResolvedValue(sub());
    await svc.submit(ctx, 'p1', dto);
    const [known, request] = (evaluateThesisSubmission as jest.Mock).mock
      .calls[0];
    expect(known).toEqual([
      { version: 1, contentDigest: 'cd1', intentId: 'i1', receiptId: 'rc1' },
      { version: 3, contentDigest: 'cd3', intentId: 'i3', receiptId: 'rc3' },
    ]);
    expect(request).toEqual({ contentDigest: 'cd1', intentId: 'i1' });
  });

  it('a replayed verdict for identical bytes returns the existing version without writing', async () => {
    const { tx, svc } = setup();
    const same = sub();
    tx.research_thesis_submissions.findFirst
      .mockResolvedValueOnce(same)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(same);
    (evaluateThesisSubmission as jest.Mock).mockReturnValue({
      ok: true,
      status: 'replayed',
      version: 1,
      receiptId: 'rc1',
    });
    await expect(svc.submit(ctx, 'p1', dto)).resolves.toMatchObject({
      id: 's1',
      receipt_id: 'rc1',
    });
    expect(tx.research_thesis_submissions.create).not.toHaveBeenCalled();
  });

  it('a refused verdict is audited and surfaces as an intent conflict without writing', async () => {
    const { tx, svc } = setup();
    (evaluateThesisSubmission as jest.Mock).mockReturnValue({
      ok: false,
      code: 'INTENT_REUSED',
    });
    await expect(svc.submit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.submission.denied',
      changes: { code: 'INTENT_REUSED' },
    });
    expect(tx.research_thesis_submissions.create).not.toHaveBeenCalled();
  });

  it('maps a unique race to an intent conflict and rethrows other errors', async () => {
    const { tx, svc } = setup();
    tx.research_thesis_submissions.create.mockRejectedValue(unique());
    await expect(svc.submit(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    tx.research_thesis_submissions.create.mockRejectedValue(new Error('boom'));
    await expect(svc.submit(ctx, 'p1', dto)).rejects.toThrow('boom');
  });
});
