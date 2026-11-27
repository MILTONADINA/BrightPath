import {
  REVOKED_KEY_CEILING,
  RevocationSetTooLarge,
  revokedKeyIds,
} from './release-authority-revocation.helper';

/** D-CP-7: the revoked-key set is read bounded and never partially. */
describe('revokedKeyIds ceiling (D-CP-7, bounded read)', () => {
  const tx = (n: number) => {
    const findMany = jest.fn(async ({ take }: { take: number }) =>
      Array.from({ length: Math.min(n, take) }, (_, i) => ({
        key_id: `k${String(i).padStart(4, '0')}`,
      })),
    );
    return {
      findMany,
      tx: { release_authority_key_revocations: { findMany } } as never,
    };
  };

  it('reads at most REVOKED_KEY_CEILING + 1 rows for the target', async () => {
    const t = tx(3);
    await expect(revokedKeyIds(t.tx, 'target-a')).resolves.toEqual(
      new Set(['k0000', 'k0001', 'k0002']),
    );
    expect(t.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { target_key: 'target-a' },
        take: REVOKED_KEY_CEILING + 1,
      }),
    );
  });

  it('accepts exactly the ceiling', async () => {
    await expect(
      revokedKeyIds(tx(REVOKED_KEY_CEILING).tx, 't'),
    ).resolves.toHaveProperty('size', REVOKED_KEY_CEILING);
  });

  it('refuses REVOCATION_SET_TOO_LARGE past the ceiling instead of returning a partial set', async () => {
    const p = revokedKeyIds(tx(REVOKED_KEY_CEILING + 1).tx, 't');
    await expect(p).rejects.toBeInstanceOf(RevocationSetTooLarge);
    await expect(
      revokedKeyIds(tx(REVOKED_KEY_CEILING + 5).tx, 't'),
    ).rejects.toMatchObject({ code: 'REVOCATION_SET_TOO_LARGE' });
  });
});
