// Dumps the database catalog of the billing tables from a whole-chain replay.
// Usage: node billing-catalog.mjs <checkout> <output.json>
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const [checkout, output] = process.argv.slice(2);
const { replayChain } = await import(
  resolve(checkout, 'scripts/lib/pglite-whole-chain-replay.mjs')
);
const tables = [
  'billing_term_calendars',
  'platform_billing_accounts',
  'platform_billing_periods',
  'platform_billing_period_events',
  'platform_billing_standing_revisions',
];
const { db, failures } = await replayChain(
  resolve(checkout, 'supabase/migrations'),
);
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const catalog = { failures: failures.length, tables: {} };
for (const table of tables) {
  const name = 'public.' + table;
  catalog.tables[table] = {
    rls: await rows(
      `SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid=$1::regclass`,
      [name],
    ),
    triggers: await rows(
      `SELECT pg_get_triggerdef(oid) AS def, tgenabled FROM pg_trigger
       WHERE tgrelid=$1::regclass AND NOT tgisinternal ORDER BY tgname`,
      [name],
    ),
    acl: await rows(
      `SELECT coalesce(r.rolname,'PUBLIC') AS grantee, a.privilege_type
       FROM pg_class c, aclexplode(c.relacl) a LEFT JOIN pg_roles r ON r.oid=a.grantee
       WHERE c.oid=$1::regclass ORDER BY 1,2`,
      [name],
    ),
    columnAcl: await rows(
      `SELECT att.attname, coalesce(r.rolname,'PUBLIC') AS grantee, a.privilege_type
       FROM pg_attribute att, aclexplode(att.attacl) a LEFT JOIN pg_roles r ON r.oid=a.grantee
       WHERE att.attrelid=$1::regclass AND att.attacl IS NOT NULL ORDER BY 1,2,3`,
      [name],
    ),
    policies: await rows(
      `SELECT policyname, cmd, qual, with_check, roles::text AS roles FROM pg_policies
       WHERE schemaname='public' AND tablename=$1 ORDER BY 1`,
      [table],
    ),
  };
}
catalog.sequence = await rows(
  `SELECT coalesce(r.rolname,'PUBLIC') AS grantee, a.privilege_type
   FROM pg_class c, aclexplode(c.relacl) a LEFT JOIN pg_roles r ON r.oid=a.grantee
   WHERE c.oid='public.platform_billing_period_events_revision_seq'::regclass ORDER BY 1,2`,
);
await db.close();
await writeFile(output, JSON.stringify(catalog, null, 2) + '\n');
console.log(`catalog written, replay failures=${failures.length}`);
