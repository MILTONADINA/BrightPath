import { ForbiddenException } from '@nestjs/common';
import { PayrollCorrectionService } from './payroll-correction.service';
import {
  PAYROLL_CORRECTION_PARENT_PENDING,
  PAYROLL_CORRECTION_UNKNOWN,
} from './payroll-corrections';
import { PAYROLL_SELF_APPROVAL_DENIED } from './payroll-approval';

jest.mock('./payroll-run-context', () => ({
  ...jest.requireActual('./payroll-run-context'),
  requireEnabled: jest.fn(),
  requireFreshStepUp: jest.fn(),
  findVisibleRun: jest.fn(),
}));
import { findVisibleRun } from './payroll-run-context';

const version = (
  id: string,
  status: 'APPROVED' | 'PENDING',
  extra: Record<string, unknown> = {},
) => ({
  runId: id,
  version: 2,
  parentRunId: 'run-1',
  approvedNet: '90.00',
  currency: 'KES',
  correctionId: id,
  status,
  ...extra,
});

function run(versions: unknown[]) {
  return {
    id: 'run-1',
    currency: 'KES',
    snapshot: { version: 1, cohortDigest: 'cohort-1' },
    calculation: {
      lines: [{ kind: 'NET', amount: '100.00' }],
      contentDigest: 'calc-1',
    },
    // Corrections amend an approved run (D29-CORRECTION-APPROVED).
    approvals: [
      {
        status: 'APPROVED',
        runId: 'run-1',
        runVersion: 1,
        cohortDigest: 'cohort-1',
        calculationDigest: 'calc-1',
      },
    ],
    ledgers: [],
    versions,
    correctionKinds: {},
  };
}

function build(versions: unknown[], named = true) {
  (findVisibleRun as jest.Mock).mockResolvedValue(run(versions));
  const refused = () =>
    Promise.reject(new ForbiddenException({ code: 'APPROVER_NOT_NAMED' }));
  const approvers = {
    requireNamedApprover: jest.fn(() =>
      named ? Promise.resolve() : refused(),
    ),
    requireNamedApproverInTransaction: jest.fn().mockResolvedValue(undefined),
  };
  const store = { put: jest.fn().mockResolvedValue(undefined) };
  const profiles = { current: jest.fn().mockReturnValue({}) };
  return {
    service: new PayrollCorrectionService(
      store as never,
      profiles as never,
      approvers as never,
    ),
    approvers,
    store,
  };
}

const actor = { principalId: 'approver-1' } as never;

describe('PayrollCorrectionService.approveCorrection coverage', () => {
  it('refuses an actor the school did not name and stores nothing', async () => {
    const { service, store } = build(
      [version('c-1', 'PENDING', { preparerId: 'prep-1' })],
      false,
    );
    await expect(
      service.approveCorrection(actor, 'run-1', 'c-1'),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'APPROVER_NOT_NAMED' },
    });
    expect(store.put).not.toHaveBeenCalled();
  });

  it('answers 403 when the approver prepared the correction', async () => {
    const { service, store } = build([
      version('c-1', 'PENDING', { preparerId: 'approver-1' }),
    ]);
    await expect(
      service.approveCorrection(actor, 'run-1', 'c-1'),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: PAYROLL_SELF_APPROVAL_DENIED },
    });
    expect(store.put).not.toHaveBeenCalled();
  });

  it('answers 409 when the parent correction is still pending', async () => {
    const { service } = build([
      version('c-1', 'PENDING', { preparerId: 'prep-1' }),
      version('c-2', 'PENDING', { preparerId: 'prep-1' }),
    ]);
    await expect(
      service.approveCorrection(actor, 'run-1', 'c-2'),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: PAYROLL_CORRECTION_PARENT_PENDING },
    });
  });

  it('answers 422 for an unknown correction id', async () => {
    const { service } = build([]);
    await expect(
      service.approveCorrection(actor, 'run-1', 'nope'),
    ).rejects.toMatchObject({
      status: 422,
      response: { code: PAYROLL_CORRECTION_UNKNOWN },
    });
  });

  it('approves a pending correction, persists it and reports headroom', async () => {
    const { service, store, approvers } = build([
      version('c-1', 'PENDING', { preparerId: 'prep-1' }),
    ]);
    const out = await service.approveCorrection(actor, 'run-1', 'c-1');
    expect(out.replay).toBe(false);
    expect(out.version).toMatchObject({
      status: 'APPROVED',
      approverId: 'approver-1',
    });
    expect(store.put).toHaveBeenCalledTimes(1);
    // The write carries the nomination check for its own transaction.
    const [, , inTransaction] = store.put.mock.calls[0] as [
      unknown,
      string,
      (tx: unknown) => Promise<void>,
    ];
    expect(approvers.requireNamedApproverInTransaction).not.toHaveBeenCalled();
    await inTransaction('tx');
    expect(approvers.requireNamedApproverInTransaction).toHaveBeenCalledWith(
      'tx',
      undefined,
      undefined,
      'payroll.run_approval',
      'approver-1',
    );
    expect(out.headroom).toBeDefined();
  });

  it('replays an already approved correction without writing', async () => {
    const { service, store } = build([
      version('c-1', 'APPROVED', { preparerId: 'prep-1' }),
    ]);
    const out = await service.approveCorrection(actor, 'run-1', 'c-1');
    expect(out.replay).toBe(true);
    expect(store.put).not.toHaveBeenCalled();
  });
});
