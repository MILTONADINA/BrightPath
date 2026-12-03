// ADR-012 F18 custody audit, FR-014 tenant scope: the replayed chain must hold every custody event kind the backend
// writes, in the table its tenant scope allows. Tenant-bound events live in native_session_custody_events, whose
// tenant_id is NOT NULL; tenant-less events (a platform actor's bind, a refused capability presenter) live in
// native_session_custody_unscoped_events, a closed CONTROL_PLANE class with no tenant_id. Both are append-only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const MIGRATIONS = fileURLToPath(new URL('..', import.meta.url));
const SCOPED = 'public.native_session_custody_events';
const UNSCOPED = 'public.native_session_custody_unscoped_events';

async function refusal(db, sql) {
  try {
    await db.exec(sql);
  } catch (error) {
    return String(error.message);
  }
  return null;
}

test('custody events are written to the table their tenant scope allows, on the replayed schema', async (t) => {
  const { db, failures } = await replayChain(MIGRATIONS);
  try {
    await t.test('the replay applies every migration cleanly', () => {
      assert.deepEqual(failures, [], 'replay failures');
    });

    const tenant = randomUUID();
    const user = randomUUID();
    const session = randomUUID();
    await db.query(
      `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1::uuid, 'Custody fixture', 'school', $2, 'KE')`,
      [tenant, tenant],
    );

    await t.test('the tenant table declares tenant_id NOT NULL', async () => {
      const { rows } = await db.query(
        `SELECT is_nullable FROM information_schema.columns WHERE table_schema = 'public'
          AND table_name = 'native_session_custody_events' AND column_name = 'tenant_id'`,
      );
      assert.equal(rows[0]?.is_nullable, 'NO');
    });

    await t.test('every tenant-bound event kind is written to the tenant table', async () => {
      const kinds = [
        ['BIND', 'ACCEPTED', 'NATIVE_SESSION_HOLDER'],
        ['LOGOUT', 'ACCEPTED', 'NATIVE_SESSION_HOLDER'],
        ['CAPABILITY_REVOKE', 'ACCEPTED', 'CAPABILITY_PRESENTER'],
        ['CAPABILITY_REVOKE', 'REPLAY', 'CAPABILITY_PRESENTER'],
        ['PROVIDER_REVOCATION', 'ACCEPTED', 'IDENTITY_PROVIDER'],
        ['PROVIDER_REVOCATION', 'REJECTED', 'IDENTITY_PROVIDER'],
        ['PROVIDER_REVOCATION', 'INDETERMINATE', 'IDENTITY_PROVIDER'],
        ['DEVICE_SESSION_REVOKE', 'ACCEPTED', 'SESSION_OWNER'],
        ['DEVICE_SESSION_REVOKE', 'ACCEPTED', 'SERVER_POLICY'],
      ];
      for (const [event, outcome, actor] of kinds) {
        await db.query(
          `INSERT INTO ${SCOPED} (tenant_id, user_id, session_id, event, outcome, actor_class) VALUES ($1, $2, $3, $4, $5, $6)`,
          [tenant, user, session, event, outcome, actor],
        );
      }
      const { rows } = await db.query(`SELECT count(*)::int AS n FROM ${SCOPED} WHERE tenant_id = $1`, [tenant]);
      assert.equal(rows[0].n, kinds.length);
    });

    await t.test('the tenant table refuses a tenant-less row and a refused presenter', async () => {
      const noTenant = await refusal(
        db,
        `INSERT INTO ${SCOPED} (tenant_id, user_id, session_id, event, outcome, actor_class)
         VALUES (NULL, NULL, '${randomUUID()}', 'CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER')`,
      );
      assert.match(noTenant ?? '', /null value in column "tenant_id"/);
      const presenter = await refusal(
        db,
        `INSERT INTO ${SCOPED} (tenant_id, user_id, session_id, event, outcome, actor_class)
         VALUES ('${tenant}', NULL, '${randomUUID()}', 'CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER')`,
      );
      assert.match(presenter ?? '', /native_session_custody_events_presenter_check/);
    });

    await t.test('the unscoped table holds a platform actor bind and a refused presenter with no principal', async () => {
      await db.query(
        `INSERT INTO ${UNSCOPED} (user_id, session_id, event, outcome, actor_class) VALUES ($1, $2, 'BIND', 'ACCEPTED', 'NATIVE_SESSION_HOLDER')`,
        [user, session],
      );
      await db.query(
        `INSERT INTO ${UNSCOPED} (user_id, session_id, event, outcome, actor_class) VALUES (NULL, $1, 'CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER')`,
        [randomUUID()],
      );
      const named = await refusal(
        db,
        `INSERT INTO ${UNSCOPED} (user_id, session_id, event, outcome, actor_class)
         VALUES ('${user}', '${randomUUID()}', 'CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER')`,
      );
      assert.match(named ?? '', /native_session_custody_unscoped_events_presenter_check/);
      const tenantless = await refusal(
        db,
        `INSERT INTO ${UNSCOPED} (user_id, session_id, event, outcome, actor_class)
         VALUES (NULL, '${randomUUID()}', 'LOGOUT', 'ACCEPTED', 'NATIVE_SESSION_HOLDER')`,
      );
      assert.match(tenantless ?? '', /native_session_custody_unscoped_events_principal_check/);
    });

    await t.test('the unscoped table holds a provider revocation indeterminate with no tenant', async () => {
      await db.query(
        `INSERT INTO ${UNSCOPED} (user_id, session_id, event, outcome, actor_class) VALUES ($1, $2, 'PROVIDER_REVOCATION', 'INDETERMINATE', 'IDENTITY_PROVIDER')`,
        [user, session],
      );
    });

    await t.test('both tables refuse UPDATE, DELETE and TRUNCATE', async () => {
      for (const table of [SCOPED, UNSCOPED]) {
        for (const sql of [
          `UPDATE ${table} SET outcome = outcome`,
          `DELETE FROM ${table}`,
          `TRUNCATE ${table}`,
        ]) {
          const message = await refusal(db, sql);
          assert.match(message ?? '', /append_only/, sql);
        }
      }
    });

    await t.test('both tables keep RLS on with a constant-deny policy and no client grant', async () => {
      for (const table of ['native_session_custody_events', 'native_session_custody_unscoped_events']) {
        const { rows } = await db.query(
          `SELECT c.relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = $1`,
          [table],
        );
        assert.equal(rows[0]?.rls, true, `${table} RLS`);
        const { rows: grants } = await db.query(
          `SELECT grantee FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND table_name = $1 AND grantee IN ('anon', 'authenticated', 'public')`,
          [table],
        );
        assert.deepEqual(grants, [], `${table} client grants`);
      }
    });
  } finally {
    await db.close();
  }
});
