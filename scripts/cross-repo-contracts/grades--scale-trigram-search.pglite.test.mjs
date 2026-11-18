// Moved from backend/src/grades/scale-trigram-search.pglite.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
// Enforces INV-SCALE-002 (cited by the original spec) under INV-VERIFY-010 gate [83].
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/grades");
import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
const ROOT = join(__dirname, '../../..');
const RUNNER = join(__dirname, '../queues/scale-pglite-runner.mjs');
const MIGRATION = join(ROOT, 'supabase/migrations/20261118150000_scale_trigram_search_indexes.sql');
const ROWS = 20000;
function plans(withMigration) {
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
    const out = JSON.parse(execFileSync(process.execPath, [RUNNER], {
        input: JSON.stringify(steps),
        cwd: ROOT,
        env: { ...process.env, PGLITE_EXTENSIONS: 'pg_trgm' },
    }).toString());
    expect(out.map((r, i) => (r.error ? `${i}:${r.error}` : null)).filter(Boolean)).toEqual([]);
    return [3, 4].map((i) => (out[i].rows ?? []).map((r) => r['QUERY PLAN']).join('\n'));
}
it('SCALE-3-trgm: recovery mailbox and assessment search use trigram indexes, not scans', () => {
    const [email, assessment] = plans(true);
    expect(email).toMatch(/idx_users_email_trgm/);
    expect(email).not.toMatch(/Seq Scan on users/);
    expect(assessment).toMatch(/idx_assessments_name_trgm/);
    expect(assessment).not.toMatch(/Seq Scan on assessments/);
});
