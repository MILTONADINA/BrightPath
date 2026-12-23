// J167 AC-J167-7: replay the committed migration chain and write a payroll cohort
// member that names no payee account. argv[2] is the checkout root.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.argv[2];
const { replayChain } = await import(pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href);
const upTo = process.argv[3];
const { db, files, failures } = await replayChain(join(root, 'supabase/migrations'), upTo ? { upTo } : {});
console.log(`replayed ${files.length} migrations, ${failures.length} failed, last ${files.at(-1)}`);
for (const f of failures) console.log(`  failed ${f.file}: ${f.error}`);

const T = 'a0000000-0000-4000-8000-000000000001';
const O = 'b0000000-0000-4000-8000-000000000001';
const RUN = 'c0000000-0000-4000-8000-000000000001';
const STAFF = 'e1111111-1111-4111-8111-111111111111';
const digest = `sha256:${'a'.repeat(64)}`;

async function required(table, given) {
  const { rows } = await db.query(
    `SELECT column_name, data_type FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO' AND column_default IS NULL`,
    [table],
  );
  const row = { ...given };
  for (const { column_name: name, data_type: type } of rows) {
    if (name in row) continue;
    row[name] = type === 'uuid' ? O : type.includes('timestamp') || type === 'date' ? '2026-01-01' : type === 'boolean' ? false : type === 'integer' ? 0 : type === 'jsonb' ? '{}' : `probe-${name}`;
  }
  return row;
}
async function insert(table, row) {
  const keys = Object.keys(row);
  await db.query(
    `INSERT INTO public.${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
    keys.map((k) => row[k]),
  );
}
async function attempt(label, work) {
  try {
    await work();
    console.log(`${label}: accepted`);
  } catch (error) {
    console.log(`${label}: refused (${String(error.message).split('\n')[0]})`);
  }
}

await insert('tenants', await required('tenants', { id: T, country_code: 'ZA', type: 'school' }));
// A group root needs no school profile; payroll rows reference organizations only.
await insert('organizations', await required('organizations', { id: O, tenant_id: T, type: 'group' }));
const rules = await db.query(
  `INSERT INTO public.payroll_rule_sets (tenant_id, organization_id, country_code, currency, version, effective_from, status, document, content_digest)
   VALUES ($1, $2, 'ZA', 'ZAR', 'v1', '2026-01-01', 'APPROVED', '{}', $3) RETURNING id`,
  [T, O, digest],
);
await db.query(
  `INSERT INTO public.payroll_runs (id, tenant_id, organization_id, period_start, period_end, version, status, country_code, currency, currency_set, preparer_id, separation_required, rule_set_id, cohort_digest, snapshot_digest, member_count)
   VALUES ($1, $2, $3, '2026-11-01', '2026-11-30', 1, 'FROZEN', 'ZA', 'ZAR', ARRAY['ZAR'], 'prep', true, $4, $5, $5, 2)`,
  [RUN, T, O, rules.rows[0].id, digest],
);
const member = (employee, ordinal, extra = {}) => ({
  tenant_id: T,
  organization_id: O,
  run_id: RUN,
  employee_id: employee,
  input_ordinal: ordinal,
  employment_version_id: 'ev-1',
  compensation_version_id: 'cv-1',
  inputs_digest: 'sha256:in',
  ...extra,
});
await attempt('cohort member with no payee account', () => insert('payroll_cohort_members', member(STAFF, 0)));
await attempt('cohort member naming an account that does not exist', () =>
  insert('payroll_cohort_members', member('e2222222-2222-4222-8222-222222222222', 1, { payee_account_id: 'd0000000-0000-4000-8000-000000000001' })));
await attempt('update of a frozen member', () =>
  db.query(`UPDATE public.payroll_cohort_members SET compensation_version_id = 'cv-2' WHERE run_id = $1`, [RUN]));
const stored = await db.query('SELECT count(*)::int AS members, count(payee_account_id)::int AS with_account FROM public.payroll_cohort_members');
console.log(`stored ${JSON.stringify(stored.rows[0])}`);
const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid = 'public.payroll_cohort_members'::regclass`);
console.log(`row security enabled: ${rls.rows[0].relrowsecurity}`);
await db.close();
