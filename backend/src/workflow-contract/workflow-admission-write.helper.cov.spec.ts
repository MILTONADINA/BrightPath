import { Prisma } from '@prisma/client';
import { persistWorkflowAdmission } from './workflow-admission-write.helper';
import { replayOrConflict } from './workflow-admission-record.helper';

jest.mock('./workflow-admission-record.helper', () => ({
  ...jest.requireActual('./workflow-admission-record.helper'),
  replayOrConflict: jest.fn(),
  toAdmissionView: jest.fn((row: unknown) => ({ view: row })),
}));
jest.mock('./workflow-outcome-admission.helper', () => ({
  ...jest.requireActual('./workflow-outcome-admission.helper'),
  evaluateWorkflowOutcomeAdmission: jest.fn().mockReturnValue({
    declaration_id: 'd1',
    owning_requirement_id: 'R1',
    verdict: 'REFUSED',
    missing_owning_row: true,
    unapproved_elements: [{ kind: 'k', name: 'n' }],
  }),
  decideWorkflowOutcomeReachability: jest
    .fn()
    .mockReturnValue({ reachable: false, reason: 'release_restricted' }),
}));

const replay = replayOrConflict as jest.Mock;
const input = {
  tenantId: 't1',
  organizationId: 'o1',
  actorId: 'u1',
  intentId: 'i1',
  subjectKind: 'declaration',
  declaration: {},
  requestDigest: 'rd',
} as never;
const dup = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function build(txError?: unknown) {
  const tx = {
    workflow_outcome_admissions: {
      create: jest.fn().mockResolvedValue({ id: 'a1' }),
    },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    workflow_outcome_admissions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: txError
      ? jest.fn().mockRejectedValue(txError)
      : jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { tx, prisma };
}

describe('persistWorkflowAdmission', () => {
  beforeEach(() => replay.mockReset());

  it('returns an earlier record for the same intent without writing', async () => {
    replay.mockReturnValue({ earlier: true });
    const { prisma } = build();
    await expect(
      persistWorkflowAdmission(prisma as never, input),
    ).resolves.toEqual({ earlier: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(
      prisma.workflow_outcome_admissions.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', organization_id: 'o1', intent_id: 'i1' });
  });

  it('writes the admission and its audit row in one transaction, id and counts only', async () => {
    replay.mockReturnValue(null);
    const { prisma, tx } = build();
    await expect(
      persistWorkflowAdmission(prisma as never, input),
    ).resolves.toEqual({ view: { id: 'a1' } });
    expect(
      tx.workflow_outcome_admissions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      intent_id: 'i1',
      reachable: false,
      evaluated_by: 'u1',
      unapproved_elements: [{ kind: 'k', name: 'n' }],
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      school_id: 'o1',
      resource_id: 'a1',
      changes: {
        unapproved_count: 1,
        reachability_reason: 'release_restricted',
      },
    });
  });

  it('a lost race answers with the winner record', async () => {
    replay.mockReturnValueOnce(null).mockReturnValueOnce({ winner: true });
    const { prisma } = build(dup());
    await expect(
      persistWorkflowAdmission(prisma as never, input),
    ).resolves.toEqual({ winner: true });
  });

  it('a lost race with no recoverable winner rethrows; other errors propagate', async () => {
    replay.mockReturnValue(null);
    const err = dup();
    await expect(
      persistWorkflowAdmission(build(err).prisma as never, input),
    ).rejects.toBe(err);
    const other = new Error('db');
    await expect(
      persistWorkflowAdmission(build(other).prisma as never, input),
    ).rejects.toBe(other);
  });
});
