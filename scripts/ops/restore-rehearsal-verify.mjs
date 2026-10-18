/**
 * Restore rehearsal: post-restore verification. Pure with respect to the
 * target: every database fact is obtained through an injected
 * `query(name, sql)` that returns psql -At text, so the decision logic is unit
 * tested without a database and the real runner supplies docker exec.
 *
 * Verification is against content, never against an exit status: a restore
 * that printed no error can still be empty.
 */
import { emptyReceipt } from './restore-rehearsal-core.mjs';

export class VerifyError extends Error {
  constructor(message) {
    super(message);
    this.code = 'verify-query-failed';
  }
}

const SAFE_IDENT = /^[a-z_][a-z0-9_]{0,62}$/;

function ident(value) {
  if (!SAFE_IDENT.test(value)) throw new VerifyError('refused to interpolate an unsafe identifier');
  return value;
}

function qualified(ref) {
  return `"${ident(ref.schema)}"."${ident(ref.table)}"`;
}

function literalList(values) {
  return `ARRAY[${values.map((v) => `'${ident(v)}'`).join(',')}]::text[]`;
}

function toInt(name, text) {
  if (!/^\d{1,18}$/.test(text)) throw new VerifyError(`query ${name} returned a non-integer`);
  return Number(text);
}

function toJson(name, text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new VerifyError(`query ${name} returned invalid JSON`);
  }
}

async function tableRows(query, name, ref) {
  const exists = await query(`${name}_exists`, `SELECT to_regclass('${qualified(ref).replace(/'/g, "''")}') IS NOT NULL`);
  if (exists !== 't') return null;
  return toInt(name, await query(name, `SELECT count(*) FROM ${qualified(ref)}`));
}

/**
 * @param query async (name, sql) => trimmed psql -At output
 * @param opts { schemas, sentinels, expectedCounts, requireRls, createTableStatements }
 * @returns { verification, failures }
 */
export async function verifyTarget(query, opts) {
  const failures = [];
  const verification = emptyReceipt().verification;
  const schemas = literalList(opts.schemas);

  verification.tables_total = toInt(
    'tables_total',
    await query(
      'tables_total',
      "SELECT count(*) FROM information_schema.tables WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog','information_schema') AND table_schema !~ '^pg_'",
    ),
  );
  verification.tables_by_schema = toJson(
    'tables_by_schema',
    await query(
      'tables_by_schema',
      `SELECT coalesce(json_object_agg(table_schema, c), '{}'::json) FROM (SELECT table_schema, count(*) AS c FROM information_schema.tables WHERE table_type = 'BASE TABLE' AND table_schema = ANY(${schemas}) GROUP BY 1) x`,
    ),
  );
  verification.rls_enabled_tables = toInt(
    'rls_enabled_tables',
    await query(
      'rls_enabled_tables',
      `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p') AND c.relrowsecurity AND n.nspname = ANY(${schemas})`,
    ),
  );
  verification.rls_disabled_tables = toInt(
    'rls_disabled_tables',
    await query(
      'rls_disabled_tables',
      `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p') AND NOT c.relrowsecurity AND n.nspname = ANY(${schemas})`,
    ),
  );
  verification.rls_disabled_sample = toJson(
    'rls_disabled_sample',
    await query(
      'rls_disabled_sample',
      `SELECT coalesce(json_agg(name), '[]'::json) FROM (SELECT n.nspname || '.' || c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p') AND NOT c.relrowsecurity AND n.nspname = ANY(${schemas}) ORDER BY 1 LIMIT 25) s`,
    ),
  );
  verification.policies = toInt(
    'policies',
    await query('policies', `SELECT count(*) FROM pg_policies WHERE schemaname = ANY(${schemas})`),
  );
  verification.functions = toInt(
    'functions',
    await query(
      'functions',
      `SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = ANY(${schemas})`,
    ),
  );
  verification.database_size_bytes = toInt(
    'database_size_bytes',
    await query('database_size_bytes', 'SELECT pg_database_size(current_database())'),
  );

  const ledger = await query('ledger_exists', "SELECT to_regclass('supabase_migrations.schema_migrations') IS NOT NULL");
  if (ledger === 't') {
    const head = await query('ledger_head', 'SELECT coalesce(max(version), \'\') FROM supabase_migrations.schema_migrations');
    verification.ledger_head = head === '' ? null : head;
  }

  const bff = await query('bff_exists', "SELECT to_regclass('public.bff_sessions') IS NOT NULL");
  if (bff === 't') {
    verification.bff_nonterminal_sessions = toInt(
      'bff_nonterminal_sessions',
      await query(
        'bff_nonterminal_sessions',
        "SELECT count(*) FROM public.bff_sessions WHERE state IN ('ACTIVE','REFRESHING')",
      ),
    );
  }

  if (verification.tables_total < opts.createTableStatements) {
    failures.push({
      code: 'tables-missing-after-restore',
      message: `restored ${verification.tables_total} base tables but the dump declares ${opts.createTableStatements} CREATE TABLE statements`,
    });
  }

  for (const sentinel of opts.sentinels) {
    const rows = await tableRows(query, 'sentinel', sentinel);
    const ok = rows !== null && rows >= sentinel.minRows;
    verification.sentinels.push({
      table: `${sentinel.schema}.${sentinel.table}`,
      min_rows: sentinel.minRows,
      rows,
      ok,
    });
    if (!ok) {
      failures.push({
        code: 'sentinel-failed',
        message: `${sentinel.schema}.${sentinel.table} ${rows === null ? 'is missing' : `has ${rows} rows (< ${sentinel.minRows})`}`,
      });
    }
  }

  for (const [tableName, expected] of Object.entries(opts.expectedCounts ?? {})) {
    const parts = tableName.split('.');
    const ref = { schema: parts[0], table: parts[1] };
    const actual = await tableRows(query, 'expected', ref);
    const ok = actual === expected;
    verification.expected_counts.push({ table: tableName, expected, actual, ok });
    if (!ok) {
      failures.push({
        code: 'counts-mismatch',
        message: `${tableName} has ${actual === null ? 'no table' : `${actual} rows`}, expected ${expected}`,
      });
    }
  }

  if (opts.requireRls && verification.rls_disabled_tables > 0) {
    failures.push({
      code: 'rls-disabled',
      message: `${verification.rls_disabled_tables} base table(s) in ${opts.schemas.join(',')} lack row level security`,
    });
  }

  return { verification, failures };
}
