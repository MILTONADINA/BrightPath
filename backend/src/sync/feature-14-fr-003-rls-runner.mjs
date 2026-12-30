// Child process for feature-14-fr-003-isolation.repo-contract.test.ts (jest
// cannot load PGlite). Replays the whole migration chain under the Supabase
// role stub, then asks what the client roles can reach. Prints one JSON object.
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const [migrations, fixture] = [process.argv[2], JSON.parse(process.argv[3])];
const { db, failures } = await replayChain(migrations);
const rows = async (sql) => (await db.query(sql)).rows;

const PUBLIC_RELATIONS = `pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f')`;
const census = {
  replayFailures: failures,
  tables: (
    await rows(
      `SELECT count(*)::int AS n FROM ${PUBLIC_RELATIONS} AND c.relkind IN ('r', 'p')`,
    )
  )[0].n,
  withoutRls: await rows(
    `SELECT c.relname FROM ${PUBLIC_RELATIONS} AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity`,
  ),
  schemaUsage:
    await rows(`SELECT r.role FROM (VALUES ('anon'), ('authenticated')) AS r(role)
    WHERE has_schema_privilege(r.role, 'public', 'USAGE')`),
  clientReach:
    await rows(`SELECT r.role, c.relname FROM (VALUES ('anon'), ('authenticated')) AS r(role),
    ${PUBLIC_RELATIONS} AND (has_any_column_privilege(r.role, c.oid, 'SELECT, INSERT, UPDATE')
      OR has_table_privilege(r.role, c.oid, 'DELETE, TRUNCATE'))`),
  definerReach:
    await rows(`SELECT r.role, p.proname FROM (VALUES ('anon'), ('authenticated')) AS r(role), pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef AND has_function_privilege(r.role, p.oid, 'EXECUTE')`),
};

// One row of tenant B, written past FK and guard triggers.
await db.exec(`SET session_replication_role = 'replica';
  INSERT INTO public.sync_operation_intents
    (tenant_id, intent_id, operation_id, record_id, semantic_digest, idempotency_key, status, principal_id)
  VALUES ('${fixture.tenantB}', '${fixture.intentId}', 'attendance_records.upsert', '${fixture.recordId}',
    repeat('a', 64), 'fixture-key-0001', 'COMMITTED', '${fixture.userB}');
  SET session_replication_role = 'origin';`);

const BY_ID = `SELECT intent_id FROM public.sync_operation_intents WHERE intent_id = '${fixture.intentId}'`;

/** One read by the foreign UUID as `role`, in a transaction that rolls back. */
async function readAs(role, claims, { grant = false } = {}) {
  await db.exec('BEGIN');
  try {
    if (grant) {
      await db.exec(`GRANT USAGE ON SCHEMA public TO anon, authenticated;
        GRANT SELECT ON public.sync_operation_intents TO anon, authenticated;`);
    }
    await db.query(
      `SELECT set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)`,
      [JSON.stringify(claims), claims.sub ?? ''],
    );
    await db.exec(`SET LOCAL ROLE ${role}`);
    return { rows: (await rows(BY_ID)).length };
  } catch (error) {
    return { error: error.message };
  } finally {
    await db.exec('ROLLBACK');
  }
}

const actors = {
  foreignTenant: [
    'authenticated',
    { sub: fixture.userA, tenant_id: fixture.tenantA },
  ],
  nullScope: ['authenticated', {}],
  forgedGlobalClass: [
    'authenticated',
    {
      sub: fixture.userA,
      role: 'service_role',
      app_metadata: { scope_class: 'PLATFORM', tenant_id: fixture.tenantB },
    },
  ],
  anonymous: ['anon', {}],
};
const denied = {};
const rowSecurityAlone = {};
for (const [name, [role, claims]] of Object.entries(actors)) {
  denied[name] = await readAs(role, claims);
  // Both privileges handed back: row security must still show nothing.
  rowSecurityAlone[name] = await readAs(role, claims, { grant: true });
}
const maintenance = await readAs('service_role', {});

await db.close();
process.stdout.write(
  JSON.stringify({ census, denied, rowSecurityAlone, maintenance }),
);
