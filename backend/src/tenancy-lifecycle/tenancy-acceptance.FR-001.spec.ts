/**
 * Feature 36 FR-001 (BP-BLUEPRINT-0098-001, BP-BLUEPRINT-0098-AC-001):
 * tenancy acceptance with separate principals across two tenants and sibling
 * leaves. Each case is a property that holds on the unmutated code and is
 * re-run under one named mutation that must make it fail.
 */
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import * as helper from './authority-generation.helper';
import { assertQueuedIntentAuthority, stampQueuedIntent } from './revocation-replay.helper';
import {
  ADMIN_A,
  LEAF_A1,
  LEAF_A2,
  LEAF_B1,
  leaf,
  makeTwoTenantDb,
  PRINCIPAL_A1,
  PRINCIPAL_A2,
  PRINCIPAL_B1,
  principal,
  TENANT_A,
  TENANT_B,
  type TwoTenantMutations,
} from './testing/two-tenant.fixture';

const denied = (p: Promise<unknown>) => p.then(() => false, () => true);

const bump = (db: ReturnType<typeof makeTwoTenantDb>, tenantId: string, principalId: string | null, reason: helper.AuthorityRevocationReason) =>
  db.prisma.$transaction((tx: any) => db.generations().bump(tx, { tenantId, principalId, reason, actorUserId: ADMIN_A }));

afterEach(() => jest.restoreAllMocks());

/** Bootstrap race: two instances revoke a never-seen principal at once. */
async function bootstrapRaceHolds(m: TwoTenantMutations = {}) {
  const db = makeTwoTenantDb(m);
  const stale = await db.generations().readCommitted(TENANT_A, PRINCIPAL_A1);
  const results = await Promise.all([
    bump(db, TENANT_A, PRINCIPAL_A1, 'ROLE'),
    bump(db, TENANT_A, PRINCIPAL_A1, 'ASSIGNMENT'),
  ]);
  const committed = await db.generations().readCommitted(TENANT_A, PRINCIPAL_A1);
  return (
    new Set(results.map(String)).size === 2 &&
    committed.principalGeneration === BigInt(2) &&
    !helper.isSnapshotCurrent(stale, committed)
  );
}

/** Revocation between queue and effect denies the queued intent. */
async function queueThenRevokeHolds() {
  const db = makeTwoTenantDb();
  const service = db.generations();
  const scope = leaf(TENANT_A, LEAF_A1);
  const stamp = await stampQueuedIntent(service, principal(PRINCIPAL_A1, TENANT_A), scope);
  await bump(db, TENANT_A, PRINCIPAL_A1, 'SCHOOL_SCOPE');
  return denied(
    assertQueuedIntentAuthority(service, { principalId: PRINCIPAL_A1, scope, generationStamp: stamp, state: 'queued' }, async () => true),
  );
}

/** Sibling leaves and tenants: a narrowing stays local, a tenant-wide one reaches every leaf of that tenant only. */
async function siblingIsolationHolds() {
  const db = makeTwoTenantDb();
  const s = db.generations();
  const a1 = await s.readCommitted(TENANT_A, PRINCIPAL_A1);
  const a2 = await s.readCommitted(TENANT_A, PRINCIPAL_A2);
  const b1 = await s.readCommitted(TENANT_B, PRINCIPAL_B1);
  await bump(db, TENANT_A, PRINCIPAL_A1, 'ROLE');
  const a1Denied = await denied(s.assertCurrentAuthority(principal(PRINCIPAL_A1, TENANT_A), leaf(TENANT_A, LEAF_A1), a1));
  const a2Allowed = !(await denied(s.assertCurrentAuthority(principal(PRINCIPAL_A2, TENANT_A), leaf(TENANT_A, LEAF_A2), a2)));
  await bump(db, TENANT_A, null, 'TENANT_RESTRICTION');
  const a2DeniedAfterTenantWide = await denied(
    s.assertCurrentAuthority(principal(PRINCIPAL_A2, TENANT_A), leaf(TENANT_A, LEAF_A2), a2),
  );
  const b1Allowed = !(await denied(s.assertCurrentAuthority(principal(PRINCIPAL_B1, TENANT_B), leaf(TENANT_B, LEAF_B1), b1)));
  return a1Denied && a2Allowed && a2DeniedAfterTenantWide && b1Allowed;
}

/** Backend predicate (service_role bypasses RLS): a foreign leaf is never accepted. */
async function crossTenantLeafRefusedHolds(m: TwoTenantMutations = {}) {
  const s = makeTwoTenantDb(m).generations();
  return denied(s.assertCurrentAuthority(principal(PRINCIPAL_A1, TENANT_A), leaf(TENANT_A, LEAF_B1)));
}

/** Restoring an older backup cannot lower a generation or resurrect revoked authority. */
async function restoreIsolationHolds(m: TwoTenantMutations = {}) {
  const db = makeTwoTenantDb(m);
  const s = db.generations();
  await bump(db, TENANT_B, PRINCIPAL_B1, 'ROLE');
  const bBefore = db.backup(TENANT_B);
  const savedA = db.backup(TENANT_A);
  const preRevoke = await s.readCommitted(TENANT_A, PRINCIPAL_A1);
  await bump(db, TENANT_A, PRINCIPAL_A1, 'ROLE');
  try {
    db.restore(TENANT_A, savedA);
  } catch {
    /* refused by the monotonic trigger */
  }
  const resurrected = !(await denied(
    s.assertCurrentAuthority(principal(PRINCIPAL_A1, TENANT_A), leaf(TENANT_A, LEAF_A1), preRevoke),
  ));
  const bUntouched = JSON.stringify(db.backup(TENANT_B), (_k, v) => (typeof v === 'bigint' ? v.toString() : v)) ===
    JSON.stringify(bBefore, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
  return !resurrected && bUntouched;
}

/** Role-specific RLS expectations, read from the migration that creates the table. */
function rlsExpectationsHold(sql: string) {
  const table = 'public.authority_generations';
  const enabled = sql.includes(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
  const restrictiveDeny = new RegExp(
    `CREATE POLICY \\w+ ON ${table.replace('.', '\\.')}\\s+AS RESTRICTIVE FOR ALL TO anon, authenticated USING \\(false\\) WITH CHECK \\(false\\);`,
  ).test(sql);
  const revoked = sql.includes(`REVOKE ALL ON ${table} FROM anon, authenticated;`);
  const policies = sql.match(/CREATE POLICY[\s\S]*?;/g) ?? [];
  const noPermissive = policies.every((p) => /AS RESTRICTIVE/.test(p));
  const noDynamicSql = !/\bEXECUTE\s+format|\bDO\s+\$\$/i.test(sql);
  return enabled && restrictiveDeny && revoked && noPermissive && noDynamicSql;
}

function migrationSql(): string {
  const dir = resolve(__dirname, '../../../supabase/migrations');
  const file = readdirSync(dir).find((f) => f.endsWith('_36_tenancy_lifecycle_controls.sql'));
  if (!file) throw new Error('authority_generations migration is missing');
  return readFileSync(join(dir, file), 'utf8');
}

describe('FR-001 two-tenant sibling-leaf acceptance, each case with a failing mutation', () => {
  it('bootstrap race: concurrent first revocations yield two distinct generations', async () => {
    await expect(bootstrapRaceHolds()).resolves.toBe(true);
  });
  it('MUTATION nonAtomicBump (lost update) makes the bootstrap race case fail', async () => {
    await expect(bootstrapRaceHolds({ nonAtomicBump: true })).resolves.toBe(false);
  });

  it('revocation between queue and effect denies the queued intent', async () => {
    await expect(queueThenRevokeHolds()).resolves.toBe(true);
  });
  it('MUTATION generation comparison always current makes the queue/effect case fail', async () => {
    jest.spyOn(helper, 'isSnapshotCurrent').mockReturnValue(true);
    await expect(queueThenRevokeHolds()).resolves.toBe(false);
  });

  it('separate principals on sibling leaves and tenants stay isolated', async () => {
    await expect(siblingIsolationHolds()).resolves.toBe(true);
  });
  it('MUTATION comparing only the principal generation makes the sibling case fail', async () => {
    jest
      .spyOn(helper, 'isSnapshotCurrent')
      .mockImplementation((o, c) => o.principalGeneration === c.principalGeneration);
    await expect(siblingIsolationHolds()).resolves.toBe(false);
  });

  it('role-specific RLS: anon and authenticated denied statically; no permissive policy', () => {
    expect(rlsExpectationsHold(migrationSql())).toBe(true);
  });
  it('MUTATION dropping the restrictive policy or adding a permissive one makes the RLS case fail', () => {
    const sql = migrationSql();
    expect(rlsExpectationsHold(sql.replace(/CREATE POLICY authority_generations_deny_direct[\s\S]*?;/, ''))).toBe(false);
    expect(
      rlsExpectationsHold(`${sql}\nCREATE POLICY open_read ON public.authority_generations FOR SELECT TO authenticated USING (true);`),
    ).toBe(false);
    expect(rlsExpectationsHold(sql.replace('ENABLE ROW LEVEL SECURITY', 'DISABLE ROW LEVEL SECURITY'))).toBe(false);
  });

  it('service_role bypasses RLS, so the backend predicate refuses a foreign leaf', async () => {
    await expect(crossTenantLeafRefusedHolds()).resolves.toBe(true);
  });
  it('MUTATION dropping the tenant predicate makes the cross-tenant case fail', async () => {
    await expect(crossTenantLeafRefusedHolds({ ignoreTenantPredicate: true })).resolves.toBe(false);
  });

  it('restore isolation: an older backup cannot resurrect revoked authority and leaves the other tenant untouched', async () => {
    await expect(restoreIsolationHolds()).resolves.toBe(true);
  });
  it('MUTATION removing the monotonic trigger makes the restore case fail', async () => {
    await expect(restoreIsolationHolds({ allowGenerationDecrease: true })).resolves.toBe(false);
  });
});
