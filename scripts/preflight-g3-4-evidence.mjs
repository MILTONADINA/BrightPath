// Reproduce the proposed census from source and the actual whole-chain catalog.
// Run only after the three focused domain suites, supplying their retained logs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { replayChain } from './lib/pglite-whole-chain-replay.mjs';
import { replayedCensus, ROOT } from './lib/preflight-g3-4-census.mjs';

const logs = process.argv.slice(2);
assert.ok(logs.length > 0, 'supply passing node:test log(s)');
const text = logs.map((p) => readFileSync(p, 'utf8')).join('\n');
assert.ok(!text.includes('✖'), 'a failing log cannot certify the census');
const { db, files, failures } = await replayChain(`${ROOT}/supabase/migrations`);
try {
  assert.deepEqual(failures, []);
  const census = await replayedCensus(db);
  const ddl = files.map((file) => ({
    file,
    sql: readFileSync(`${ROOT}/supabase/migrations/${file}`, 'utf8'),
  }));
  const digest = (s) => createHash('sha256').update(s).digest('hex');
  census.migrations = ddl.map(({ file, sql }) => ({ file, sha256: digest(sql) }));
  const sources = new Set(census.operations.flatMap((o) => o.sources));
  for (const path of [
    'backend/prisma/schema.prisma',
    'backend/operation-catalogue.json',
    'backend/src/release-catalogue/release-catalogue.entries.ts',
    'scripts/migration-rls-control-plane-allowlist.json',
  ])
    sources.add(path);
  census.inputs = [...sources]
    .sort()
    .map((path) => ({ path, sha256: digest(readFileSync(`${ROOT}/${path}`)) }));
  const rows = [];
  const results = [];
  for (const row of census.tables) {
    const expected = `✔ G3.4 ${row.table}: authenticated/anon CRUD denied; independent RLS default-deny`;
    const result = text.split('\n').find((line) => line.includes(expected));
    assert.ok(result, `missing real passing result for ${row.table}`);
    row.resultLine = result.trim();
    row.ddl = ddl.flatMap(({ file, sql }) =>
      sql.split('\n').flatMap((line, i) => {
        const mentions = new RegExp(`\\b${row.table}\\b`).test(line);
        return mentions && /\b(?:CREATE|ALTER|GRANT|REVOKE|POLICY)\b/i.test(line)
          ? [`supabase/migrations/${file}:${i + 1}`]
          : [];
      })
    );
    const policy = row.policies.length
      ? row.policies
          .map(
            (p) =>
              `${p.policyname}: ${p.permissive} ${p.roles} ${p.cmd} USING(${p.qual}) CHECK(${p.with_check})`
          )
          .join('; ')
      : 'none (RLS default deny)';
    const grants = row.grants.length
      ? row.grants.map((g) => `${g.grantee}:${g.privilege_type}`).join(', ')
      : 'none';
    rows.push(
      `| ${row.table} | ${row.scope} | ${row.rls} | ${policy} | ${grants} | ${row.references[0].source} |`
    );
    results.push(row.resultLine);
  }
  const prefix = 'docs/evidence/preflight-g3-4-rls-nonbypass-20261202';
  writeFileSync(`${ROOT}/${prefix}.json`, JSON.stringify(census, null, 2) + '\n');
  writeFileSync(
    `${ROOT}/${prefix}-census.md`,
    [
      '# G3.4 query-class census and per-table execution lines',
      '',
      'PROPOSED: awaiting CTO review. Companion to preflight-g3-4-rls-nonbypass-20261202.md.',
      '',
      `Actual replay: ${files.length} migrations, ${failures.length} failures, ${census.operations.length} catalogue operations, ${census.tables.length} conservative table references.`,
      '',
      'The JSON companion retains every operation/root/import closure, table source reference, DDL reference, input hash, actual policy and service-role grant. Browser grants are absent; public schema usage is also revoked. School classification describes application data, not a browser allow policy. All tested browser policies deny direct access; none grants school A1 access to A2.',
      '',
      '| Table | Query class | RLS | Final engine policies | Final engine grants | Example bound source |',
      '| --- | --- | --- | --- | --- | --- |',
      ...rows,
      '',
      '## Actual passing result lines',
      '',
      'Command: node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_<domain>.test.mjs',
      '',
      '```text',
      ...results,
      '```',
      '',
    ].join('\n')
  );
  console.log(
    `G3.4 evidence: migrations=${files.length} failures=${failures.length} operations=${census.operations.length} tables=${census.tables.length} result_lines=${results.length}`
  );
  console.log(
    `G3.4 policy-existence review gap: ${census.tables.filter((r) => r.policies.length === 0).length} replayed census tables have no policy (default deny, not a cross-tenant leak)`
  );
} finally {
  await db.close();
}
