import { AlumniDispatchWorker } from './alumni-dispatch-worker.helper';

jest.mock('./alumni-dispatch-worker-claim.helper', () => ({
  listQueuedDispatchScopes: jest.fn(),
  boundedDispatchPorts: jest.fn((ports: unknown) => ports),
  acquireDispatchLease: jest.fn(),
  releaseDispatchLease: jest.fn(),
  resolveDispatchPrincipal: jest.fn(),
}));

import { listQueuedDispatchScopes } from './alumni-dispatch-worker-claim.helper';

describe('AlumniDispatchWorker.run edges', () => {
  it('uses the default clock and counts a scope whose work throws a non-Error', async () => {
    (listQueuedDispatchScopes as jest.Mock).mockResolvedValue([
      { tenantId: 'tenant-test-1', organizationId: 'org-test-1' },
    ]);
    const ports = { flagEnabled: jest.fn().mockRejectedValue('scope-down') };
    const worker = new AlumniDispatchWorker(
      {} as never,
      {} as never,
      ports as never,
    );
    const summary = await worker.run({ budgetMs: 0 });
    expect(summary).toMatchObject({ scopes: 1, failed: 1 });
    expect(ports.flagEnabled).toHaveBeenCalledWith(
      'tenant-test-1',
      'alumni.comms.enabled',
    );
  });

  it('stops before a scope once the budget has already elapsed', async () => {
    (listQueuedDispatchScopes as jest.Mock).mockResolvedValue([
      { tenantId: 'tenant-test-1', organizationId: 'org-test-1' },
    ]);
    const ports = { flagEnabled: jest.fn() };
    const worker = new AlumniDispatchWorker(
      {} as never,
      {} as never,
      ports as never,
    );
    const clock = jest
      .fn()
      .mockReturnValueOnce(new Date(1_000))
      .mockReturnValue(new Date(5_000));
    const summary = await worker.run({ budgetMs: 10 }, clock);
    expect(summary.scopes).toBe(0);
    expect(ports.flagEnabled).not.toHaveBeenCalled();
  });
});
