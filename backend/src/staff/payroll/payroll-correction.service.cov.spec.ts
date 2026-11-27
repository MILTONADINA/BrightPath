import { PayrollCorrectionService } from './payroll-correction.service';
import {
  PAYROLL_CORRECTION_PARENT_PENDING,
  PAYROLL_CORRECTION_UNKNOWN,
} from './payroll-corrections';
import {
  PAYROLL_CAPABILITY_APPROVE,
  PAYROLL_CAPABILITY_MISSING,
  PAYROLL_SELF_APPROVAL_DENIED,
} from './payroll-approval';

jest.mock('./payroll-run-context', () => ({
  ...jest.requireActual('./payroll-run-context'),
  requireEnabled: jest.fn(),
  requireFreshStepUp: jest.fn(),
  findVisibleRun: jest.fn(),
  capabilitiesOf: jest.fn(),
}));
import { capabilitiesOf, findVisibleRun } from './payroll-run-context';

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
    snapshot: { version: 1 },
    calculation: { lines: [{ kind: 'NET', amount: '100.00' }] },
    ledgers: [],
    versions,
    correctionKinds: {},
  };
}

function build(
  versions: unknown[],
  caps: string[] = [PAYROLL_CAPABILITY_APPROVE],
) {
  (findVisibleRun as jest.Mock).mockResolvedValue(run(versions));
  (capabilitiesOf as jest.Mock).mockReturnValue(caps);
  const store = { put: jest.fn().mockResolvedValue(undefined) };
  const profiles = { current: jest.fn().mockReturnValue({}) };
  return {
    service: new PayrollCorrectionService(store as never, profiles as never),
    store,
  };
}

const actor = { principalId: 'approver-1' } as never;

describe('PayrollCorrectionService.approveCorrection coverage', () => {
  it('refuses an actor without the approve capability and stores nothing', async () => {
    const { service, store } = build(
      [version('c-1', 'PENDING', { preparerId: 'prep-1' })],
      [],
    );
    await expect(
      service.approveCorrection(actor, 'run-1', 'c-1'),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: PAYROLL_CAPABILITY_MISSING },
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
    const { service, store } = build([
      version('c-1', 'PENDING', { preparerId: 'prep-1' }),
    ]);
    const out = await service.approveCorrection(actor, 'run-1', 'c-1');
    expect(out.replay).toBe(false);
    expect(out.version).toMatchObject({
      status: 'APPROVED',
      approverId: 'approver-1',
    });
    expect(store.put).toHaveBeenCalledTimes(1);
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
