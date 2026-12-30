import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';

// SCALE-3 (INV-SCALE-002): the BASELINE half of the V1 case-insensitive lookup
// proof. This spec runs PGlite (with pg_trgm) over synthetic growing tables and
// proves that WITHOUT 20261118150000_scale_trigram_search_indexes.sql both
// lookups — recovery/invitation `users.email ILIKE` and the assessment list
// `assessments.name ILIKE %term%` — scan the table, so the index proof cannot
// be vacuous.
//
// The WITH-migration half reads supabase/migrations, which is outside the
// canonical backend mount (INV-VERIFY-097); it runs as
// scripts/cross-repo-contracts/grades--scale-trigram-search.pglite.test.mjs at
// gate [83].
//
// PGlite runs in a child process (jest cannot load it; see the runner).

const BACKEND = join(__dirname, '../..');
const RUNNER = join(__dirname, '../queues/scale-pglite-runner.mjs');
const ROWS = 20000;

type Result = { rows?: Array<Record<string, string>>; error?: string };

function plans(): string[] {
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
    { sql: 'SELECT 1' },
    { sql: 'ANALYZE' },
    {
      sql: `EXPLAIN SELECT id FROM public.users WHERE email ILIKE 'staff777@school17.example' AND deleted_at IS NULL AND status = 'active' LIMIT 1`,
      values: [],
    },
    {
      sql: `EXPLAIN SELECT id FROM public.assessments WHERE name ILIKE '%quiz 1234%'`,
      values: [],
    },
  ];
  const out = JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify(steps),
      cwd: BACKEND,
      env: { ...process.env, PGLITE_EXTENSIONS: 'pg_trgm' },
    }).toString(),
  ) as Result[];
  expect(
    out.map((r, i) => (r.error ? `${i}:${r.error}` : null)).filter(Boolean),
  ).toEqual([]);
  return [3, 4].map((i) =>
    (out[i].rows ?? []).map((r) => r['QUERY PLAN']).join('\n'),
  );
}

describe('SCALE-3 trigram-served V1 case-insensitive lookups (INV-SCALE-002)', () => {
  // The baseline is only evidence about the product while its synthetic tables
  // carry the product's columns: a seq scan over a narrower or differently
  // typed column proves nothing about public.users or public.assessments.
  // backend/prisma/schema.prisma is the product's declaration of both tables.
  it('SCALE-3-trgm-baseline: the synthetic tables mirror the product columns in prisma/schema.prisma', () => {
    const schema = readFileSync(join(BACKEND, 'prisma/schema.prisma'), 'utf8');
    const model = (name: string): Record<string, string> => {
      const block = schema.match(
        new RegExp(`^model ${name} \\{([\\s\\S]*?)^\\}`, 'm'),
      );
      if (!block)
        throw new Error(`model ${name} is not in prisma/schema.prisma`);
      return Object.fromEntries(
        block[1]
          .split('\n')
          .map((l) => l.trim().split(/\s+/))
          .filter((p) => /^\w+$/.test(p[0] ?? ''))
          .map((p) => [p[0], p.slice(1).join(' ')]),
      );
    };
    const users = model('public_users');
    expect(schema).toMatch(
      /^model public_users \{[\s\S]*?@@map\("users"\)[\s\S]*?^\}/m,
    );
    expect(users.email).toMatch(/^String @unique @db\.VarChar\(255\)/);
    expect(users.status).toMatch(/^String @default\("active"\)/);
    expect(users.deleted_at).toMatch(/^DateTime\? @db\.Timestamptz/);
    expect(users.tenant_id).toMatch(/^String\? @db\.Uuid/);
    const assessments = model('assessments');
    expect(assessments.name).toMatch(/^String @db\.VarChar\(255\)/);
    expect(assessments.tenant_id).toMatch(/^String @db\.Uuid/);
  });

  it('SCALE-3-trgm-baseline: without the migration both lookups scan the table', () => {
    const [email, assessment] = plans();
    expect(email).toMatch(/Seq Scan on users/);
    expect(assessment).toMatch(/Seq Scan on assessments/);
  });
});
