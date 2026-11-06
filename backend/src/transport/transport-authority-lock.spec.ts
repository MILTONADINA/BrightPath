// PENDING-MIGRATION-COVERAGE: transport_handover_authorities @ 20261020000100_bpa_transport.sql
// Clause: INV-CONC-001 - authority and clock are read under the database lock.
import { Prisma } from '@prisma/client';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  loadAuthoritiesLocked,
  lockAuthorityRows,
} from './transport-authorities.helper';

// The backend-only verification mount has no supabase/ tree, so the spec reads
// the bundled copy and, where the checkout has the PostgreSQL proof's fixture,
// requires the two to be byte-identical.
const fixture = readFileSync(
  join(__dirname, 'fixtures', 'bpa_transport_authority_lock.sql'),
  'utf8',
);
const proofFixturePath = join(
  __dirname,
  '..',
  '..',
  '..',
  'supabase',
  'migrations',
  'tests',
  'fixtures',
  'bpa_transport_authority_lock.sql',
);
const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();
const SCOPE = { tenant_id: 'tenant-1', organization_id: 'org-1' };

// The statement the guarded lock hands to $queryRaw, captured without a database.
const lockedStatement = async (
  recipientRef: string | null,
): Promise<Prisma.Sql> => {
  const $queryRaw = jest.fn(async (_sql: Prisma.Sql) => []);
  await lockAuthorityRows(
    { $queryRaw } as never,
    SCOPE,
    'student-1',
    recipientRef,
  );
  return $queryRaw.mock.calls[0][0];
};

describe('authorityLockSql [PENDING MIGRATION — NOT DEPLOYED: transport_handover_authorities]', () => {
  it('bundled fixture equals the PostgreSQL proof fixture when it is present', () => {
    if (existsSync(proofFixturePath)) {
      expect(readFileSync(proofFixturePath, 'utf8')).toBe(fixture);
    }
  });

  it('with a recipient is exactly the statement the PostgreSQL proof runs', async () => {
    const sql = await lockedStatement('guardian-1');
    expect(collapse(sql.text)).toBe(collapse(fixture));
    expect(sql.values).toEqual([
      'tenant-1',
      'org-1',
      'student-1',
      'guardian-1',
    ]);
  });

  it('without a recipient locks every authority row of the learner and nothing narrower', async () => {
    const sql = await lockedStatement(null);
    expect(collapse(sql.text)).toBe(
      collapse(fixture).replace(' AND recipient_ref = $4', ''),
    );
    expect(sql.text).not.toContain('recipient_ref');
    expect(sql.values).toEqual(['tenant-1', 'org-1', 'student-1']);
  });
});

describe('loadAuthoritiesLocked', () => {
  afterEach(() => jest.useRealTimers());

  it('judges currency at the instant the lock is granted, not before the wait', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-10-18T10:00:00.000Z'));
    const validTo = new Date('2026-10-18T10:00:01.000Z');
    const row = {
      recipient_ref: 'guardian-1',
      valid_from: new Date('2026-10-01T00:00:00.000Z'),
      valid_to: validTo,
      revoked_at: null,
    };
    const findMany = jest.fn(async ({ where }: { where: { OR?: unknown[] } }) =>
      // The live read only returns rows whose window contains the bound `now`.
      where.OR && validTo.getTime() > Date.now() ? [row] : [],
    );
    const tx = {
      // The lock wait outlasts the authority's validity.
      $queryRaw: jest.fn(async () => {
        jest.setSystemTime(new Date('2026-10-18T10:00:02.000Z'));
        return [];
      }),
      transport_handover_authorities: { findMany },
    };
    const result = await loadAuthoritiesLocked(
      tx as never,
      SCOPE,
      'student-1',
      'guardian-1',
    );
    expect(result.at.toISOString()).toBe('2026-10-18T10:00:02.000Z');
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { valid_from: { lte: result.at } },
    });
    // The expired authority is not returned as live; only the stale fallback is.
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});
