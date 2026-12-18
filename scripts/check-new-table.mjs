#!/usr/bin/env node
/**
 * check-new-table.mjs: every gate and catalogue requirement that applies to a newly created table, in one step.
 *
 * Why: control_plane_pending_elevations (PR #911, 12-13/14) stopped the merge path four times, one missing
 * item at a time (access policy, scope class, restore note, Prisma model, the G3.4 census pin, the FR-014
 * review record), each found only by a long gate run. This script checks a new table against every item at
 * once, in about a minute, before any long run.
 *
 * Where the list comes from: the gate scripts that ci-local-gates.sh runs and that read the migration chain or
 * the Prisma schema. PER_TABLE maps each requirement to its gate section and source file. NOT_PER_TABLE names the
 * other migration-reading gate scripts (tests of one feature's tables, fixtures, runners). The script rebuilds that
 * set from ci-local-gates.sh on every run and fails ("CHECKLIST STALE") when a gate script reads migrations or the
 * Prisma schema and is in neither list, so a new gate cannot be silently missing from the checklist.
 *
 * Usage (repository root):
 *   node scripts/check-new-table.mjs                 tables created by migrations added since the merge base
 *   node scripts/check-new-table.mjs --base <rev>     ... since <rev> (default origin/dev, then dev)
 *   node scripts/check-new-table.mjs --table <name>   one table (repeatable)
 *   node scripts/check-new-table.mjs --static-only    only the file checks (S1-S8), no gate scripts
 *   node scripts/check-new-table.mjs --selftest       the static checks against fixtures with named rejections
 * Exit: 0 every item PASS; 1 an item FAIL or the checklist is stale; 2 cannot run.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATIONS = 'supabase/migrations';
const PRISMA = 'backend/prisma/schema.prisma';
const ALLOWLIST = 'scripts/migration-rls-control-plane-allowlist.json';
const REVERSE_LIST = 'scripts/migration-replay-known-reverse-tables.txt';
const SCOPE_REGISTRY = 'backend/src/common/domain-persistence-contract/scope-class.helper.ts';
const GATES = 'scripts/ci-local-gates.sh';

// Gate scripts whose verdict covers every table. [section, command, source]. A run fails the item when the script
// exits non-zero or prints a line that names the table next to a failure word.
export const PER_TABLE = [
  [
    '62',
    ['node', 'scripts/check-migration-rls.mjs'],
    'RLS on, a policy, tenant_id or a reasoned control-plane catalogue entry with pins',
  ],
  [
    '73',
    ['node', 'scripts/check-migration-review.mjs'],
    'static RLS, USING, WITH CHECK, access-path index, restore note, scope class header, history triggers',
  ],
  [
    '72',
    ['node', 'scripts/check-domain-persistence-contract.mjs'],
    'FR-001 model/migration/DTO, FR-006, FR-008 JSON, FR-014 scope class with a reviewed contract',
  ],
  [
    '47',
    ['node', 'scripts/check-prisma-applied-native-types.mjs'],
    'Prisma date and money native types match the applied DDL',
  ],
  [
    '88',
    ['node', 'scripts/check-grant-before-rls.mjs'],
    'authenticated ends the chain with no ungated INSERT/UPDATE/DELETE',
  ],
  [
    '16',
    ['node', 'scripts/migration-credential-scan.mjs'],
    'no credentials, auth.users writes or top-level grants in migrations',
  ],
  [
    '69',
    ['node', 'scripts/check-migration-order.mjs'],
    'migration name format and order after the merge base',
  ],
  [
    '91',
    ['node', 'scripts/check-tenancy-invariants.mjs'],
    'backend queries keep their tenant/scope predicates',
  ],
  [
    '55',
    ['node', 'scripts/check-migration-only-ddl.mjs'],
    'DDL travels only through the migration chain',
  ],
  [
    '31',
    ['node', 'scripts/check-vendored-baseline-freshness.mjs'],
    'vendored public contract is fresh',
  ],
  [
    '43',
    ['node', 'scripts/check-applied-schema-deps.mjs'],
    'backend schema dependencies are applied',
  ],
  [
    '52',
    ['node', 'scripts/scan-unapplied-schema-deps.mjs'],
    'no unapplied Supabase table/column dependency',
  ],
  [
    '60',
    [
      'node',
      '--test',
      'scripts/prisma-schema-drift.test.mjs',
      'scripts/migration-replay-known-lists.test.mjs',
    ],
    'Prisma schema vs replayed chain; known-list shrink-only',
  ],
  [
    '17',
    [
      'node',
      '--test',
      'supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs',
      'supabase/migrations/tests/preflight_g3_4_academic.test.mjs',
      'supabase/migrations/tests/preflight_g3_4_finance.test.mjs',
    ],
    'G3.4 whole-chain census pin (preflight-g3-4.helper.mjs) and client-access denial',
  ],
  [
    '84',
    ['node', 'scripts/check-backend-jest-mount-scope.mjs'],
    'backend jest specs read only inside backend/',
  ],
];
// Migration-reading gate scripts that are not a per-table requirement (one feature's own tables, fixtures, runners,
// generators, the checkers' own tests). Reviewed 2026-12-14 from ci-local-gates.sh; see the header.
export const NOT_PER_TABLE = new Set(
  `deploy/selfhost/tests/backup-restore.test.mjs deploy/selfhost/tests/provider-account-limiter.test.mjs
deploy/selfhost/tests/regression.sh scripts/assessment-soft-delete-migration.test.mjs scripts/check-dto-column-bounds.mjs
scripts/check-gate-mutation-proofs.mjs scripts/check-grant-before-rls.test.mjs scripts/check-migration-only-ddl.test.mjs
scripts/check-migration-order.test.mjs scripts/check-migration-replay.sh scripts/check-migration-rls.test.mjs
scripts/check-wire-contract-roundtrip.mjs scripts/comm-dispatch-queue-privacy.pglite.test.mjs
scripts/cross-repo-contracts/academic-versions--FR-021.cohort-capacity-guard.test.mjs
scripts/cross-repo-contracts/assets--FR-009.stock-projection-backfill.test.mjs
scripts/cross-repo-contracts/audit--platform-audit-fr-004-fr-007.test.mjs scripts/cross-repo-contracts/auth--bff-mfa.pglite.test.mjs
scripts/cross-repo-contracts/auth-ceremonies--auth-abuse-budget.ddl.test.mjs
scripts/cross-repo-contracts/auth-ceremonies--fr-002-password-ceremony.test.mjs
scripts/cross-repo-contracts/clinical-billing--clinical-billing.FR-008.test.mjs
scripts/cross-repo-contracts/clinical-medication--clinical-medication.FR-001.test.mjs
scripts/cross-repo-contracts/common--graph-domain-persistence-acceptance.test.mjs
scripts/cross-repo-contracts/common--graph-provider-data-exchange-fr-003.test.mjs
scripts/cross-repo-contracts/common--workflow-contract--FR-004.transition-record.test.mjs
scripts/cross-repo-contracts/files--lifecycle--fr-007-capability-custody.test.mjs
scripts/cross-repo-contracts/finance-adjustments--legacy--FR-009.legacy-currency.test.mjs
scripts/cross-repo-contracts/finance-adjustments--rows--FR-013.test.mjs scripts/cross-repo-contracts/grades--scale-trigram-search.pglite.test.mjs
scripts/cross-repo-contracts/identity--identity-FR-012-US-21.8-propagation.test.mjs
scripts/cross-repo-contracts/identity--identity-FR-023-FR-016-FR-013-records.test.mjs
scripts/cross-repo-contracts/library--library-offline-boundary.test.mjs scripts/cross-repo-contracts/migration-text-contracts.test.mjs
scripts/cross-repo-contracts/queues--scale-job-dead-letter.pglite.test.mjs
scripts/cross-repo-contracts/tenancy-lifecycle--tenancy-acceptance.FR-001.test.mjs
scripts/cross-repo-contracts/tvet--tvet-placement-result-fr-013.test.mjs scripts/fixtures/migration-review/FR-007.migration-review.test.mjs
scripts/fixtures/migration-review/FR-015.history-append-only.test.mjs scripts/hosted-operator-concurrency.test.mjs scripts/masterpiece/loop.py
scripts/masterpiece/run-round.test.mjs scripts/masterpiece/test_control_plane.py scripts/mpesa-mutation-proof.py
scripts/pglite-whole-chain-replay.test.mjs scripts/provisioning-custody-wiring.test.mjs scripts/r122-verification-wiring.test.mjs
scripts/run-migration-regression-gate.sh scripts/run-w2-01a-r10-postgres.mjs scripts/scan-mount-fallback-evidence.mjs
scripts/sec039-support-elevation.pglite.cjs scripts/semgrep-invariants-ratchet.sh scripts/test-edge-functions.sh
scripts/test-schema-validation-guards.py scripts/vendor-applied-ddl.mjs scripts/vendor-backend-jest-inputs.mjs
supabase/migrations/tests/bff_session_stale_handle.test.mjs`
    .split(/\s+/)
    .filter(Boolean)
);

const READS_SCHEMA = [
  'supabase/migrations',
  'schema.prisma',
  'CREATE TABLE',
  'create table',
  'ENABLE ROW LEVEL SECURITY',
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Gate scripts in ci-local-gates.sh that read the chain or the schema and are in neither list. */
export function unclassifiedGateScripts(
  gatesText,
  read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null)
) {
  const covered = new Set(
    PER_TABLE.flatMap(([, cmd]) => cmd.filter((a) => /\.(mjs|sh|py|js|cjs)$/.test(a)))
  );
  const found = new Set(
    gatesText.match(
      /(?:scripts|supabase\/migrations\/tests|backend\/scripts|deploy\/selfhost\/tests)\/[A-Za-z0-9_./-]+\.(?:mjs|sh|py|js|cjs)/g
    ) ?? []
  );
  return [...found]
    .filter((p) => p !== GATES && !covered.has(p) && !NOT_PER_TABLE.has(p))
    .filter((p) => {
      const t = read(p);
      return t !== null && READS_SCHEMA.some((k) => t.includes(k));
    })
    .sort();
}

/** Tables created (schema public or unqualified) by one migration's text. */
export function createdTables(sql) {
  const out = [];
  for (const m of sql.matchAll(
    /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?public"?\.)?"?([a-z_][a-z0-9_]*)"?\s*\(/gi
  ))
    out.push(m[1].toLowerCase());
  return out;
}

/** The file checks S1-S8 for one table. files: {migration, prisma, allowlist, reverse, registry} texts. */
export function staticChecks(table, f) {
  const t = esc(table);
  const res = [];
  const add = (id, source, ok, detail) => res.push({ id, source, ok, detail });
  const sql = f.migration ?? '';
  const cols =
    (sql.match(
      new RegExp(
        `create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?(?:"?public"?\\.)?"?${t}"?\\s*\\(([\\s\\S]*?)\\n\\);`,
        'i'
      )
    ) ?? [])[1] ?? '';
  const tenant = /\btenant_id\b/.test(cols);
  add('S1 creating migration found', MIGRATIONS, sql.length > 0, f.migrationPath ?? 'none');
  add(
    'S2 RLS enabled in the creating migration',
    `${MIGRATIONS} [62] [73]`,
    new RegExp(
      `alter\\s+table\\s+(?:"?public"?\\.)?"?${t}"?\\s+enable\\s+row\\s+level\\s+security`,
      'i'
    ).test(sql),
    ''
  );
  const policies = [
    ...sql.matchAll(
      new RegExp(`create\\s+policy\\s+[^;]*?\\son\\s+(?:"?public"?\\.)?"?${t}"?\\b([^;]*);`, 'gi')
    ),
  ].map((m) => m[1]);
  add(
    'S3 a policy with USING, and WITH CHECK on a write policy',
    `${MIGRATIONS} [73]`,
    policies.length > 0 &&
      policies.some((p) => /\busing\s*\(/i.test(p)) &&
      policies.every(
        (p) =>
          !/\bfor\s+(all|insert|update)\b|^(?![\s\S]*\bfor\s)/i.test(p) ||
          /\bwith\s+check\s*\(/i.test(p)
      ),
    `${policies.length} polic${policies.length === 1 ? 'y' : 'ies'}`
  );
  add(
    'S4 restore note (-- Restore path: / -- Forward recovery:)',
    `${MIGRATIONS} [73]`,
    /^--\s*(restore path|forward recovery):/im.test(sql),
    ''
  );
  add(
    'S5 Prisma model',
    `${PRISMA} [60] [72]`,
    new RegExp(`^model\\s+${t}\\s*\\{`, 'm').test(f.prisma ?? ''),
    ''
  );
  add(
    'S6 not on the shrink-only replay reverse list',
    `${REVERSE_LIST} [60]`,
    !new RegExp(`^${t}\\s*$`, 'm').test(f.reverse ?? ''),
    ''
  );
  if (tenant) {
    add(
      'S7 tenant_id column (tenant-scoped)',
      `${MIGRATIONS} [62] [72] [73]`,
      true,
      'tenant_id present'
    );
  } else {
    add(
      'S7a scope class header line (--   table  CLASS  owner: ...)',
      `${MIGRATIONS} [73]`,
      new RegExp(`^--\\s+${t}\\s+[A-Z_]+\\s+owner:\\s*\\S`, 'm').test(sql),
      'no tenant_id'
    );
    let entry = null;
    try {
      entry = JSON.parse(f.allowlist ?? '[]');
    } catch {
      entry = null;
    }
    const list = Array.isArray(entry) ? entry : (entry?.entries ?? entry?.tables ?? []);
    const hit =
      Array.isArray(list) &&
      list.some((e) => (e?.table ?? e?.name) === table && (e?.reason ?? '').length >= 40);
    add(
      'S7b control-plane catalogue entry with a reason (pins moved)',
      `${ALLOWLIST} [62]`,
      hit,
      ''
    );
    add(
      'S7c independently reviewed contract registered (FR-014)',
      `${SCOPE_REGISTRY} [72]`,
      new RegExp(`table:\\s*'${t}'`).test(f.registry ?? ''),
      ''
    );
  }
  return res;
}

function sh(cmd, args) {
  return spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}
function gitOut(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}
function read(p) {
  return existsSync(p) ? readFileSync(p, 'utf8') : null;
}

function selftest() {
  const good = `-- Scope classes:\n--   t_cp   CONTROL_PLANE  owner: platform\n-- Restore path: additive.\nCREATE TABLE public.t_cp (\n  id uuid PRIMARY KEY\n);\nALTER TABLE public.t_cp ENABLE ROW LEVEL SECURITY;\nCREATE POLICY t_cp_deny ON public.t_cp FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);\n`;
  const files = {
    migration: good,
    prisma: 'model t_cp {\n  id String @id\n}\n',
    allowlist: JSON.stringify([{ table: 't_cp', reason: 'x'.repeat(60) }]),
    reverse: '',
    registry: "table: 't_cp',",
  };
  const fails = (f) =>
    staticChecks('t_cp', f)
      .filter((r) => !r.ok)
      .map((r) => r.id.split(' ')[0]);
  const cases = [
    ['clean', files, []],
    ['no RLS', { ...files, migration: good.replace(/ALTER TABLE[^\n]*\n/, '') }, ['S2']],
    [
      'no WITH CHECK on FOR ALL',
      { ...files, migration: good.replace(' WITH CHECK (false)', '') },
      ['S3'],
    ],
    ['no policy', { ...files, migration: good.replace(/CREATE POLICY[^\n]*\n/, '') }, ['S3']],
    [
      'no restore note',
      { ...files, migration: good.replace(/-- Restore path:[^\n]*\n/, '') },
      ['S4'],
    ],
    ['no Prisma model', { ...files, prisma: '' }, ['S5']],
    ['on reverse list', { ...files, reverse: 't_cp\n' }, ['S6']],
    ['no scope header', { ...files, migration: good.replace(/-- {3}t_cp[^\n]*\n/, '') }, ['S7a']],
    ['no catalogue entry', { ...files, allowlist: '[]' }, ['S7b']],
    ['no reviewed contract', { ...files, registry: '' }, ['S7c']],
  ];
  let bad = 0;
  for (const [name, f, want] of cases) {
    const got = fails(f);
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      bad++;
      console.log(
        `SELFTEST FAIL ${name}: got ${got.join(',') || 'none'} want ${want.join(',') || 'none'}`
      );
    }
  }
  if (
    createdTables(
      'CREATE TABLE IF NOT EXISTS public.a_b (\n x int);\ncreate table "c" (y int);'
    ).join() !== 'a_b,c'
  ) {
    bad++;
    console.log('SELFTEST FAIL createdTables');
  }
  const stale = unclassifiedGateScripts('node scripts/new-gate.mjs', (p) =>
    p === 'scripts/new-gate.mjs' ? 'reads supabase/migrations' : null
  );
  if (stale.join() !== 'scripts/new-gate.mjs') {
    bad++;
    console.log('SELFTEST FAIL stale-gate detection');
  }
  console.log(
    bad
      ? `selftest FAILED (${bad})`
      : `selftest OK: ${cases.length} named cases, table parse, stale-gate detection`
  );
  return bad ? 1 : 0;
}

function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const tables = [];
  let base = null;
  const staticOnly = argv.includes('--static-only');
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--table') tables.push(argv[++i]);
    else if (argv[i] === '--base') base = argv[++i];
  }
  if (!existsSync(GATES) || !existsSync(MIGRATIONS)) {
    console.log('cannot run: not a BrightPath repository root');
    return 2;
  }
  const files = readdirSync(MIGRATIONS)
    .filter((n) => /^\d{14}_.*\.sql$/.test(n))
    .sort();
  const creator = new Map();
  for (const n of files)
    for (const t of createdTables(readFileSync(join(MIGRATIONS, n), 'utf8')))
      if (!creator.has(t)) creator.set(t, n);
  if (tables.length === 0) {
    let b = base;
    if (!b)
      for (const r of ['origin/dev', 'dev']) {
        try {
          gitOut(['rev-parse', '--verify', '-q', r]);
          b = r;
          break;
        } catch {
          /* next */
        }
      }
    if (!b) {
      console.log('cannot run: no --base and no origin/dev or dev');
      return 2;
    }
    const mb = gitOut(['merge-base', b, 'HEAD']);
    const added = gitOut([
      'diff',
      '--name-only',
      '--diff-filter=A',
      `${mb}...HEAD`,
      '--',
      MIGRATIONS,
    ])
      .split('\n')
      .filter((p) => /\/\d{14}_.*\.sql$/.test(p));
    for (const p of added) for (const t of createdTables(readFileSync(p, 'utf8'))) tables.push(t);
    console.log(`new tables since ${b} (${mb.slice(0, 10)}): ${tables.join(', ') || 'none'}`);
  }
  let fail = 0;
  const stale = unclassifiedGateScripts(readFileSync(GATES, 'utf8'));
  if (stale.length) {
    fail++;
    console.log(
      `CHECKLIST STALE: gate scripts read the schema but are in neither list: ${stale.join(' ')}`
    );
  }
  const runs =
    staticOnly || tables.length === 0
      ? []
      : PER_TABLE.map(([sec, cmd, what]) => {
          const r = sh(cmd[0], cmd.slice(1));
          return { sec, cmd, what, rc: r.status, out: `${r.stdout ?? ''}\n${r.stderr ?? ''}` };
        });
  for (const table of tables) {
    const mig = creator.get(table);
    const f = {
      migration: mig ? readFileSync(join(MIGRATIONS, mig), 'utf8') : null,
      migrationPath: mig ? `${MIGRATIONS}/${mig}` : null,
      prisma: read(PRISMA),
      allowlist: read(ALLOWLIST),
      reverse: read(REVERSE_LIST),
      registry: read(SCOPE_REGISTRY),
    };
    console.log(`\n== ${table} (${f.migrationPath ?? 'creating migration NOT FOUND'})`);
    for (const r of staticChecks(table, f)) {
      if (!r.ok) fail++;
      console.log(
        `${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  [${r.source}]${r.detail ? `  ${r.detail}` : ''}`
      );
    }
    const red = new RegExp(`\\b${esc(table)}\\b`);
    for (const g of runs) {
      const lines = g.out
        .split('\n')
        .filter(
          (l) =>
            red.test(l) &&
            /\b(NEW|FAIL|missing|violation|invalid|unreviewed|stale|drift|mismatch|not ok)\b/i.test(
              l
            )
        );
      const ok = g.rc === 0 && lines.length === 0;
      if (!ok) fail++;
      console.log(
        `${ok ? 'PASS' : 'FAIL'}  [${g.sec}] ${g.what}  [${g.cmd.filter((a) => a.includes('/')).join(' ')}]${ok ? '' : `  rc=${g.rc} ${lines.slice(0, 2).join(' | ').slice(0, 300)}`}`
      );
    }
  }
  console.log(
    fail
      ? `\nNEW-TABLE CHECK FAIL (${fail})`
      : `\nNEW-TABLE CHECK PASS (${tables.length} table${tables.length === 1 ? '' : 's'})`
  );
  return fail ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
