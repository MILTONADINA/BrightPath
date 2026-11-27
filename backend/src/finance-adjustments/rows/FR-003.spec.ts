import { FINANCE_ADJUSTMENTS_OPERATIONS } from '../finance-adjustments.catalogue';
import {
  commitOnce,
  semanticDigest,
} from '../finance-adjustments-intent.helper';
import { principal } from './row-fixtures';

describe('FR-003 declared idempotency contract bound to operation, actor/scope and digest', () => {
  it('declares NONE for reads and ZERO_OR_ONE for every mutation', () => {
    expect(Array.from(FINANCE_ADJUSTMENTS_OPERATIONS).length).toBeGreaterThan(
      0,
    );
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS) {
      expect(op.idempotency).toBe(op.method === 'GET' ? 'NONE' : 'ZERO_OR_ONE');
    }
  });

  it('binds the digest to operation, actor and scope but not the intent id', () => {
    const body = { intent_id: 'a', amount: '1.00' };
    const base = semanticDigest(principal(), body);
    expect(semanticDigest(principal(), { ...body, intent_id: 'b' })).toBe(base);
    expect(semanticDigest(principal({ actorId: 'other' }), body)).not.toBe(
      base,
    );
    expect(semanticDigest(principal({ operationId: 'x' }), body)).not.toBe(
      base,
    );
    expect(semanticDigest(principal({ organizationId: 'y' }), body)).not.toBe(
      base,
    );
  });

  it('replays the committed effect for the same digest and refuses a different one', async () => {
    const commit = jest.fn();
    const prior = { id: '1', request_digest: 'd1' };
    await expect(commitOnce('d1', async () => prior, commit)).resolves.toEqual({
      fact: prior,
      replayed: true,
    });
    await expect(
      commitOnce('d2', async () => prior, commit),
    ).rejects.toMatchObject({ status: 409 });
    expect(commit).not.toHaveBeenCalled();
  });
});
