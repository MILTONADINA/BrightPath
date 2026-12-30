/** INV-SEC-123: the request-scoped give-back ledger. */
import { Logger } from '@nestjs/common';
import { recordCharge, releaseCharges } from './budget-ledger.helper';

describe('budget ledger', () => {
  afterEach(() => jest.restoreAllMocks());

  it('releases only charges wider than the refusing rank, and all when no rank is given', async () => {
    const req = {};
    const released: string[] = [];
    for (const rank of ['pair', 'address', 'ceiling', 'global'] as const) {
      recordCharge(req, {
        rank,
        release: async () => void released.push(rank),
      });
    }
    await releaseCharges(req, 'address');
    expect(released).toEqual(['ceiling', 'global']);
    await releaseCharges(req);
    expect(released).toEqual(['ceiling', 'global', 'pair', 'address']);
    await releaseCharges(req);
    expect(released).toHaveLength(4);
  });

  it('a failed give-back is logged by rank only and never changes the caller outcome', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const req = {};
    recordCharge(req, {
      rank: 'global',
      release: () => Promise.reject(new Error('secret-detail')),
    });
    await expect(releaseCharges(req)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('budget give-back failed: rank=global');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secret-detail');
  });
});
