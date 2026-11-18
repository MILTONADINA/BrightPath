import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';

// SCALE-3 (INV-SCALE-002): applies 20261118150000_scale_trigram_search_indexes.sql
// to PGlite (with pg_trgm) over synthetic growing tables and proves the V1
// case-insensitive lookups — recovery/invitation `users.email ILIKE` and the
// assessment list `assessments.name ILIKE %term%` — are index-served, not scans.
// PGlite runs in a child process (jest cannot load it; see the runner).

const ROOT = join(__dirname, '../../..');
const RUNNER = join(__dirname, '../queues/scale-pglite-runner.mjs');
const MIGRATION = join(ROOT, 'supabase/migrations/20261118150000_scale_trigram_search_indexes.sql');
const ROWS = 20000;

type Result = { rows?: Array<Record<string, string>>; error?: string };

function plans(withMigration: boolean): string[] {
  const steps = [
    {
      sql: `
      CREATE SCHEMA IF NOT EXISTS extensions;
      CREATE TABLE public.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email varchar(255) NOT NULL UNIQUE,
        status text NOT NULL DEFAULT 'active', deleted_at timestamptz, tenant_id uuid);
      CREATE TABLE public.assessments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
        name varchar(255) NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
      INSERT INTO public.users (email) SELECT 'staff' || g || '@school' || (g % 40) || '.example' FROM generate_series(1, ${ROWS}) g;
      INSERT INTO public.assessments (tenant_id, name) SELECT md5('t' || (g % 50))::uuid, 'Term ' || (g % 3) || ' quiz ' || g FROM generate_series(1, ${ROWS}) g;`,
    },
    { sql: withMigration ? readFileSync(MIGRATION, 'utf8') : 'SELECT 1' },
    { sql: 'ANALYZE' },
    {
      sql: `EXPLAIN SELECT id FROM public.users WHERE email ILIKE 'staff777@school17.example' AND deleted_at IS NULL AND status = 'active' LIMIT 1`,
      values: [],
    },
    { sql: `EXPLAIN SELECT id FROM public.assessments WHERE name ILIKE '%quiz 1234%'`, values: [] },
  ];
  const out = JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify(steps),
      cwd: ROOT,
      env: { ...process.env, PGLITE_EXTENSIONS: 'pg_trgm' },
    }).toString(),
  ) as Result[];
  expect(out.map((r, i) => (r.error ? `${i}:${r.error}` : null)).filter(Boolean)).toEqual([]);
  return [3, 4].map((i) => (out[i].rows ?? []).map((r) => r['QUERY PLAN']).join('\n'));
}

describe('SCALE-3 trigram-served V1 case-insensitive lookups (INV-SCALE-002)', () => {
  it('SCALE-3-trgm: recovery mailbox and assessment search use trigram indexes, not scans', () => {
    const [email, assessment] = plans(true);
    expect(email).toMatch(/idx_users_email_trgm/);
    expect(email).not.toMatch(/Seq Scan on users/);
    expect(assessment).toMatch(/idx_assessments_name_trgm/);
    expect(assessment).not.toMatch(/Seq Scan on assessments/);
  });

  it('SCALE-3-trgm-baseline: without the migration both lookups scan the table', () => {
    const [email, assessment] = plans(false);
    expect(email).toMatch(/Seq Scan on users/);
    expect(assessment).toMatch(/Seq Scan on assessments/);
  });
});
