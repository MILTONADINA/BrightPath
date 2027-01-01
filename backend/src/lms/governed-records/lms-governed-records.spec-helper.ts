/* Test support for the governed-record specs (not production code). */

/** A ledger whose record in force says recorded for exactly these proof kinds. */
export const recordedProofs = (kinds: readonly string[]) => ({
  findFirst: jest.fn(({ where }: { where: { chain_id: string } }) =>
    Promise.resolve(
      kinds.includes(where.chain_id.split(':')[1])
        ? { action: 'record', effective_until: null }
        : null,
    ),
  ),
});
