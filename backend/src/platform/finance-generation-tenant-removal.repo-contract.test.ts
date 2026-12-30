import { execFileSync } from 'child_process';
import { join } from 'path';

/**
 * BP-TENANT-DELETE-001 (feature 36 FR-019), database half: removing a tenant's
 * rows must not be refused by the finance generation trigger, and the trigger
 * must count every live-tenant write exactly as before. The product itself does
 * not hard-delete a tenant (platform-tenant-decommission.helper.ts).
 *
 * The guarantee lives in SQL and the migrations are outside backend/, so this
 * is a *.repo-contract.test.ts (gate [84]). The runner replays the whole
 * committed chain into in-process PostgreSQL twice: without and with the
 * 202612230420 block.
 */

type Failure = { code: string; message: string } | null;
type Generation = { revision: number; updated_at: string };
type Removal = {
  error: Failure;
  held: Record<string, number>;
  left: Record<string, number>;
  tenantLeft: number;
  hadGeneration: boolean;
  keptGeneration: boolean;
  ownWrites: number;
  otherWrites: number;
  othersBefore: Record<string, Generation>;
  othersAfter: Record<string, Generation>;
};
type Write = {
  name: string;
  home: number;
  away: number;
  error: string | null;
};
type Chain = {
  files: number;
  failures: unknown[];
  catalog: {
    definer: boolean;
    config: string[] | null;
    acl: string | null;
    owner: string;
    tenants_owner: string;
    tenants_forced_rls: boolean;
    public_execute: boolean;
    executors: string[];
    triggers: string[];
    lockFunction: string;
  };
  writes: Write[];
  removals: {
    full: Removal;
    cleared: Removal;
    withoutGeneration: Removal;
    blocked: Record<string, Failure>;
  };
};

jest.setTimeout(300_000);

describe('finance generation trigger on tenant removal (FR-019)', () => {
  let before: Chain;
  let after: Chain;

  beforeAll(() => {
    // The path stays inside the call: gate [36] follows a runner only where the
    // file name is the last argument of join, with no trailing comma.
    const out = execFileSync(
      process.execPath,
      [join(__dirname, 'finance-generation-tenant-removal-pglite-runner.mjs')],
      { maxBuffer: 16 * 1024 * 1024 },
    );
    const report: { before: Chain; after: Chain } = JSON.parse(out.toString());
    ({ before, after } = report);
  });

  it('replays the whole chain on both sides', () => {
    expect(before.failures).toEqual([]);
    expect(after.failures).toEqual([]);
  });

  it('AC1: removes a tenant that holds rows in thirteen of the fifteen trigger tables', () => {
    const { full } = after.removals;
    const empty = Object.entries(full.held).filter(([, n]) => n === 0);
    expect(Object.keys(full.held)).toHaveLength(15);
    expect(empty.map(([table]) => table)).toEqual([
      'payment_allocations',
      'credit_note_applications',
    ]);
    expect(full.error).toBeNull();
    expect(full.tenantLeft).toBe(0);
    expect(Object.values(full.left).filter((n) => n !== 0)).toEqual([]);
    // PostgreSQL deletes the generation row before any cascaded row's trigger
    // fires, so "bumps nothing" shows as: it had one, gets none back, and no
    // write for this tenant survives.
    expect(full.hadGeneration).toBe(true);
    expect(full.keptGeneration).toBe(false);
    expect(full.ownWrites).toBe(0);
  });

  it('AC1: removes a tenant that held all fifteen once the two blocked ones are cleared in the same transaction', () => {
    const { cleared } = after.removals;
    expect(Object.values(cleared.held).filter((n) => n < 1)).toEqual([]);
    expect(cleared.error).toBeNull();
    expect(cleared.tenantLeft).toBe(0);
    expect(Object.values(cleared.left).filter((n) => n !== 0)).toEqual([]);
  });

  it('AC1: names the other blockers, two tenant keys that do not cascade', () => {
    for (const table of ['payment_allocations', 'credit_note_applications']) {
      expect(after.removals.blocked[table]).toEqual({
        code: '23503',
        message: expect.stringContaining(`"${table}_tenant_id_fkey"`),
      });
      expect(after.removals.blocked[table]).toEqual(
        before.removals.blocked[table],
      );
    }
  });

  it('AC1: removes a tenant that has no generation row yet', () => {
    const { withoutGeneration } = after.removals;
    expect(withoutGeneration.hadGeneration).toBe(false);
    expect(withoutGeneration.error).toBeNull();
    expect(withoutGeneration.tenantLeft).toBe(0);
    expect(withoutGeneration.keptGeneration).toBe(false);
  });

  it('AC2: raises live revisions by the same amounts for every insert, update, delete and move', () => {
    expect(after.writes).toEqual(before.writes);
    const of = (prefix: string) =>
      after.writes.filter((write) => write.name.startsWith(prefix));
    // Accepted writes succeed; a comparison of two refusals would prove nothing.
    expect(
      after.writes.filter(
        (write) => !write.name.startsWith('refused') && write.error !== null,
      ),
    ).toEqual([]);
    for (const write of [...of('insert'), ...of('update')]) {
      expect(write).toMatchObject({ home: 1, away: 0 });
    }
    expect(of('move')).toHaveLength(6);
    for (const write of of('move')) {
      expect(write).toMatchObject({ home: 1, away: 1 });
    }
    expect(of('delete')).toHaveLength(14);
    for (const write of of('delete')) {
      expect(write.home).toBeGreaterThanOrEqual(1);
      expect(write.away).toBe(0);
    }
    expect(of('refused')).toEqual([
      expect.objectContaining({ home: 0, away: 0, error: '23503' }),
      expect.objectContaining({ home: 0, away: 0, error: '23503' }),
    ]);
  });

  it('AC3: keeps SECURITY DEFINER, the empty search_path and the revokes', () => {
    const fn = after.catalog;
    expect(fn.definer).toBe(true);
    expect(fn.config).toEqual(['search_path=""']);
    expect(fn.public_execute).toBe(false);
    // service_role holds EXECUTE from the later blanket grant
    // (20260904220000_emergency_supabase_boundary_containment.sql:472). A
    // trigger function cannot be called directly; the set must not change.
    expect(fn.executors).toEqual(['postgres', 'service_role']);
    expect(fn.executors).toEqual(before.catalog.executors);
    expect(fn.acl).toBe(before.catalog.acl);
    // The definer must see every tenant, or a live tenant would stop counting.
    expect(fn.owner).toBe(fn.tenants_owner);
    expect(fn.tenants_forced_rls).toBe(false);
    expect(fn.triggers).toHaveLength(15);
    expect(fn.triggers).toEqual(before.catalog.triggers);
    expect(fn.lockFunction).toBe(before.catalog.lockFunction);
  });

  it('AC4: changes no other tenant generation row', () => {
    for (const removed of [
      after.removals.full,
      after.removals.cleared,
      after.removals.withoutGeneration,
    ]) {
      expect(removed.error).toBeNull();
      expect(Object.keys(removed.othersBefore).length).toBeGreaterThan(0);
      expect(removed.othersAfter).toEqual(removed.othersBefore);
      expect(removed.otherWrites).toBe(0);
    }
  });
});
