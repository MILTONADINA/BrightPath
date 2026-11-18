import { createHash } from 'crypto';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import { readLeaveCustodySnapshot } from './boarding-custody-snapshot.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';

/**
 * INV-TRUTH-004: a custody fingerprint / snapshot computed from a partial
 * guardian set is a wrong answer, so every page must be read.
 */
const links = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `row-${String(i).padStart(4, '0')}`,
    guardian_id: `g-${String(i).padStart(4, '0')}`,
    relationship: 'GUARDIAN',
    can_pickup: true,
    custody_rights: null,
  }));

function pagedTx(all: ReturnType<typeof links>) {
  const findMany = jest.fn(
    async (args: { take: number; cursor?: { id: string }; skip?: number }) => {
      const start = args.cursor
        ? all.findIndex((r) => r.id === args.cursor?.id) + (args.skip ?? 0)
        : 0;
      return all.slice(start, start + args.take);
    },
  );
  return { findMany, tx: { student_guardians: { findMany } } };
}

describe('custody complete reads', () => {
  it('fingerprint covers every guardian across pages', async () => {
    const all = links(503);
    const { tx, findMany } = pagedTx(all);
    const digest = await computeLeaveCustodyFingerprint(
      tx as never,
      't1',
      's1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(findMany.mock.calls[0][0]).toMatchObject({ take: 500 });
    expect(findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'row-0499' },
      skip: 1,
    });
    const canonical = JSON.stringify(
      all.map((l) => [l.guardian_id, l.relationship, l.can_pickup, null]),
    );
    expect(digest).toBe(createHash('sha256').update(canonical).digest('hex'));
  });

  it('snapshot counts every guardian across pages', async () => {
    const { tx, findMany } = pagedTx(links(503));
    const exeat = {
      findFirst: jest.fn(async () => ({ student_id: 's1' })),
    };
    const full = { ...tx, exeat_requests: exeat };
    const prisma = {
      $transaction: async (fn: (t: unknown) => unknown) => fn(full),
    };
    const snapshot = await readLeaveCustodySnapshot(
      prisma as never,
      'x1',
      't1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    expect(snapshot.guardian_count).toBe(503);
    expect(snapshot.guardian_links).toHaveLength(503);
    expect(findMany.mock.calls.every((c) => c[0].take === 500)).toBe(true);
    expect(findMany.mock.calls.length).toBeGreaterThanOrEqual(4);
  });
});
