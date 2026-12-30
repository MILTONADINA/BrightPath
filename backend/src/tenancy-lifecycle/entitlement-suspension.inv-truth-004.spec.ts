/**
 * INV-TRUTH-004 / Feature 36 FR-010 (BP-SAAS-SUSPEND-001): the operations a
 * suspension stops are resolved from the WHOLE approved map. Key coverage is a
 * database aggregate, and a mapping larger than the read limit refuses the
 * suspension instead of stopping a prefix of the mapped operations.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  ENTITLEMENT_MAP_READ_MAX,
  resolveMappedOperations,
} from './entitlement-suspension.helper';

type Row = { entitlement_key: string; operation_id: string };
type Where = { entitlement_key: { in: string[] } };

function rows(key: string, count: number): Row[] {
  return Array.from({ length: count }, (_, n) => ({
    entitlement_key: key,
    operation_id: `${key.toUpperCase()}_OP_${String(n).padStart(4, '0')}`,
  }));
}

/** A double over approved map rows that honours `take`, as the database does. */
function tx(map: Row[]) {
  const scoped = (where: Where) =>
    map.filter((r) => where.entitlement_key.in.includes(r.entitlement_key));
  return {
    entitlement_operation_maps: {
      groupBy: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          [...new Set(scoped(where).map((r) => r.entitlement_key))].map(
            (entitlement_key) => ({ entitlement_key }),
          ),
        ),
      ),
      findMany: jest.fn(({ where, take }: { where: Where; take: number }) =>
        Promise.resolve(scoped(where).slice(0, take)),
      ),
    },
  };
}

describe('FR-010 suspension resolves every mapped operation (INV-TRUTH-004)', () => {
  it('FR-010 refuses a mapping larger than the read limit instead of stopping a prefix of its operations', async () => {
    const map = [...rows('alpha', 600), ...rows('beta', 600)];
    await expect(
      resolveMappedOperations(tx(map) as never, 1, ['alpha', 'beta']),
    ).rejects.toMatchObject({
      code: ErrorCode.ENTITLEMENT_OPERATION_MAP_UNAVAILABLE,
    });
  });

  it('FR-010 a mapping of exactly the read limit resolves every operation', async () => {
    const map = [...rows('alpha', 400), ...rows('beta', 600)];
    const ops = await resolveMappedOperations(tx(map) as never, 1, [
      'alpha',
      'beta',
    ]);
    expect(ops).toHaveLength(ENTITLEMENT_MAP_READ_MAX);
    expect(ops).toEqual(map.map((r) => r.operation_id).sort());
  });

  it('FR-010 key coverage comes from the aggregate: an uncovered key is named and refused', async () => {
    const db = tx(rows('alpha', 3));
    await expect(
      resolveMappedOperations(db as never, 7, ['alpha', 'gamma']),
    ).rejects.toMatchObject({
      code: ErrorCode.ENTITLEMENT_OPERATION_MAP_UNAVAILABLE,
      details: { map_version: 7, missing_keys: ['gamma'] },
    });
    expect(db.entitlement_operation_maps.groupBy.mock.calls[0][0]).toEqual({
      by: ['entitlement_key'],
      where: {
        map_version: 7,
        state: 'approved',
        entitlement_key: { in: ['alpha', 'gamma'] },
      },
      orderBy: { entitlement_key: 'asc' },
    });
  });
});
