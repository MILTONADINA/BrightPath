/** Feature 30 FR-056: the store's own rules; the database proof is the repo-contract test. */
import { PrismaOperatorRosterMark } from './operator-roster-mark.store';

const DIGEST = 'a'.repeat(64);

function world(row: { sequence: bigint; digest: string } | null) {
  const create = jest.fn(() => Promise.resolve({}));
  const table = { findFirst: jest.fn(() => Promise.resolve(row)), create };
  const tx = {
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    platform_operator_roster_marks: table,
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((run: (t: typeof tx) => unknown) => run(tx)),
  };
  return {
    prisma,
    tx,
    create,
    store: new PrismaOperatorRosterMark(prisma as never),
  };
}

describe('PrismaOperatorRosterMark', () => {
  it('reads the highest row and writes nothing', async () => {
    const w = world({ sequence: 4n, digest: DIGEST });
    await expect(w.store.read()).resolves.toEqual({
      sequence: 4,
      digest: DIGEST,
    });
    expect(w.create).not.toHaveBeenCalled();
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['nothing recorded', null],
    ['an unsafe order', { sequence: 2n ** 60n, digest: DIGEST }],
    ['a bad digest', { sequence: 1n, digest: 'x' }],
  ])('answers unknown for %s', async (_name, row) => {
    await expect(world(row).store.read()).resolves.toBeNull();
  });

  it('answers unknown for a client without the mark, never from its own connection', async () => {
    const w = world({ sequence: 4n, digest: DIGEST });
    await expect(
      w.store.read({ access_grants: {} } as never),
    ).resolves.toBeNull();
    expect(
      w.tx.platform_operator_roster_marks.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('records a higher order under the lock, inside one transaction', async () => {
    const w = world({ sequence: 1n, digest: DIGEST });
    const next = { sequence: 2, digest: 'b'.repeat(64) };
    await expect(w.store.raise(next)).resolves.toEqual(next);
    expect(w.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(w.tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(w.create).toHaveBeenCalledWith({
      data: { sequence: 2n, digest: next.digest },
    });
  });

  it('records the first roster', async () => {
    const w = world(null);
    const first = { sequence: 1, digest: DIGEST };
    await expect(w.store.raise(first)).resolves.toEqual(first);
    expect(w.create).toHaveBeenCalledTimes(1);
  });

  it.each([1, 2])('never lowers or replaces the mark (order %i)', async (n) => {
    const w = world({ sequence: 2n, digest: DIGEST });
    await expect(
      w.store.raise({ sequence: n, digest: 'b'.repeat(64) }),
    ).resolves.toEqual({ sequence: 2, digest: DIGEST });
    expect(w.create).not.toHaveBeenCalled();
  });

  it('records nothing over an unreadable stored mark', async () => {
    const w = world({ sequence: 1n, digest: 'x' });
    await expect(
      w.store.raise({ sequence: 2, digest: DIGEST }),
    ).resolves.toBeNull();
    expect(w.create).not.toHaveBeenCalled();
  });
});
