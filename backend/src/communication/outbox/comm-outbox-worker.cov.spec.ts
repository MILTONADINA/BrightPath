import { CommOutboxWorkerService } from './comm-outbox-worker.service';
import * as recheck from './comm-outbox-recheck.helper';
import * as transition from './comm-outbox-transition.helper';
import * as effect from './comm-outbox-effect.helper';

jest.mock('./comm-outbox-recheck.helper');
jest.mock('./comm-outbox-transition.helper');
jest.mock('./comm-outbox-effect.helper');

const row = { id: 'r1', generation: 2 } as never;
const adapter = { provider: 'at' } as never;

function run(accountRef?: () => string | null) {
  (recheck.recheckOutboxRow as jest.Mock).mockResolvedValue({
    ok: true,
    phone: '+2547',
  });
  (transition.reclaimExpiredLeases as jest.Mock).mockResolvedValue(0);
  (transition.claimOutboxRows as jest.Mock).mockResolvedValue([row]);
  (transition.markDispatching as jest.Mock).mockResolvedValue(3);
  (effect.runOutboxEffect as jest.Mock).mockResolvedValue('accepted');
  const service = new CommOutboxWorkerService({} as never, {
    current: () => adapter,
    ...(accountRef ? { accountRef } : {}),
  });
  return service.drain(10);
}

describe('CommOutboxWorkerService account provenance', () => {
  beforeEach(() => jest.clearAllMocks());

  it('records the adapter account when it names one', async () => {
    await expect(run(() => 'acct-1')).resolves.toMatchObject({
      accepted: 1,
      claimed: 1,
    });
    expect((transition.markDispatching as jest.Mock).mock.calls[0][3]).toEqual({
      provider: 'at',
      accountRef: 'acct-1',
    });
  });

  it('records no account when the adapter throws or returns empty', async () => {
    await run(() => {
      throw new Error('no account');
    });
    expect(
      (transition.markDispatching as jest.Mock).mock.calls[0][3].accountRef,
    ).toBeNull();
    await run(() => '');
    expect(
      (transition.markDispatching as jest.Mock).mock.calls[1][3].accountRef,
    ).toBeNull();
    await run();
    expect(
      (transition.markDispatching as jest.Mock).mock.calls[2][3].accountRef,
    ).toBeNull();
  });

  it('leaves the lease to expire when the effect pipeline throws', async () => {
    (recheck.recheckOutboxRow as jest.Mock).mockResolvedValue({
      ok: true,
      phone: '+2547',
    });
    (transition.reclaimExpiredLeases as jest.Mock).mockResolvedValue(0);
    (transition.claimOutboxRows as jest.Mock).mockResolvedValue([row]);
    (transition.markDispatching as jest.Mock).mockResolvedValue(3);
    (effect.runOutboxEffect as jest.Mock).mockRejectedValue(
      new Error('store down'),
    );
    const service = new CommOutboxWorkerService({} as never, {
      current: () => adapter,
    });
    await expect(service.drain(10)).resolves.toMatchObject({
      lostLease: 1,
      accepted: 0,
    });
  });
});
