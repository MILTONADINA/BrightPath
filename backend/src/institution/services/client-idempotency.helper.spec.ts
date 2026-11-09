import { createOrReturnByClientId } from './client-idempotency.helper';

describe('createOrReturnByClientId', () => {
  it('returns the created row and never looks for a winner on success', async () => {
    const findWinner = jest.fn();
    const row = { id: 'a' };
    await expect(
      createOrReturnByClientId(async () => row, findWinner),
    ).resolves.toBe(row);
    expect(findWinner).not.toHaveBeenCalled();
  });

  it('returns the tenant-scoped winner when the primary key already exists (P2002)', async () => {
    const winner = { id: 'a', tenant: 't1' };
    const result = await createOrReturnByClientId(
      () => Promise.reject(Object.assign(new Error('dup'), { code: 'P2002' })),
      async () => winner,
    );
    expect(result).toBe(winner);
  });

  it('rethrows the original unique error when no row of this tenant exists (cross-tenant collision is not leaked)', async () => {
    const dup = Object.assign(new Error('dup'), { code: 'P2002' });
    await expect(
      createOrReturnByClientId(
        () => Promise.reject(dup),
        async () => null,
      ),
    ).rejects.toBe(dup);
  });

  it('rethrows non-unique errors without consulting findWinner', async () => {
    const findWinner = jest.fn();
    const boom = Object.assign(new Error('db down'), { code: 'P1001' });
    await expect(
      createOrReturnByClientId(() => Promise.reject(boom), findWinner),
    ).rejects.toBe(boom);
    expect(findWinner).not.toHaveBeenCalled();
  });
});
