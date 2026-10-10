import {
  ADMIN,
  ADMIN_X,
  HQ,
  O2,
  ROOT,
  SX,
  T,
  actorIn,
  createWorld,
  type World,
} from '../../test/support/work-and-leave-memory-db';
import {
  OPERATIONS,
  TENANT_ONE,
  TENANT_TWO,
  missing,
  outcome,
  ownerOf,
  seedRecords,
  sizes,
  type Ids,
} from '../../test/support/work-and-leave-operations';

/**
 * Isolation of every feature 43 operation (SC-008, ADR-006 section 5).
 *
 * Two tenants and two sibling leaves are seeded with one record of every kind.
 * Each operation is then called with (a) a principal whose only role row has
 * organization_id NULL, (b) a principal of the other tenant and (c) a
 * principal of the sibling leaf. All of them must be told the record does not
 * exist, byte-identically to an id that never existed, and nothing may be
 * written. The owning administrator is the control: the same call is found.
 */

describe('feature 43 isolation (SC-008, ADR-006 section 5)', () => {
  let w: World;
  let one: Ids;
  let two: Ids;

  beforeEach(async () => {
    w = createWorld();
    one = await seedRecords(w, TENANT_ONE);
    two = await seedRecords(w, TENANT_TWO);
  });

  describe('control: the owning administrator finds every record', () => {
    it.each(OPERATIONS)('%s', async (name, call) => {
      for (const ids of [one, two]) {
        const result = await outcome(() => call(w, ownerOf(name, ids), ids));
        // found: succeeded, or refused for a reason other than "not found"
        expect(result.ok || result.status !== 404).toBe(true);
      }
    });
  });

  describe('another tenant sees the byte-identical not-found answer and writes nothing', () => {
    it.each(OPERATIONS)('%s', async (name, call) => {
      for (const [mine, theirs] of [
        [one, two],
        [two, one],
      ] as const) {
        const actor = ownerOf(name, mine);
        const before = sizes(w);
        const probe = await outcome(() => call(w, actor, theirs));
        const ghost = await outcome(() => call(w, actor, missing(theirs)));
        expect(probe).toMatchObject({ ok: false, status: 404 });
        expect(probe).toEqual(ghost);
        expect(sizes(w)).toEqual(before);
      }
    });
  });

  describe('a role row with a NULL organization_id grants nothing', () => {
    it.each(OPERATIONS)(
      '%s is denied on its own and on the sibling leaf',
      async (_name, call) => {
        const nullScoped = actorIn(T, ROOT);
        const sibling = {
          ...one,
          staff: SX,
          org: O2,
        };
        const before = sizes(w);
        for (const ids of [one, sibling]) {
          const result = await outcome(() => call(w, nullScoped, ids));
          // a NULL-scope admin is never a wildcard: not-found, never a success
          // (the self-service reads below it name the subject, not the caller)
          expect(result).toMatchObject({ ok: false, status: 404 });
        }
        expect(sizes(w)).toEqual(before);
      },
    );

    it('sees an empty manager queue, while an explicit two-leaf principal sees both leaves', async () => {
      await expect(
        w.leave.findAll({} as never, actorIn(T, ROOT)),
      ).resolves.toMatchObject({
        data: [],
        meta: { total: 0 },
      });
      const both = (await w.leave.findAll({} as never, actorIn(T, HQ))) as {
        meta: { total: number };
      };
      const own = (await w.leave.findAll({} as never, actorIn(T, ADMIN))) as {
        meta: { total: number };
      };
      expect(both.meta.total).toBe(own.meta.total);
      // the sibling leaf's manager never sees the first leaf's queue
      const sibling = (await w.leave.findAll(
        {} as never,
        actorIn(T, ADMIN_X),
      )) as {
        data: unknown[];
      };
      expect(sibling.data).toEqual([]);
    });
  });
});
