// Structural companion to the scalar projection. Reuses the canonical comparator
// and unchanged shrink-only allowlists; provider-owned auth is not bootstrapped here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { allowKey, diff, FK_ACTION, parse } from './prisma-schema-drift.mjs';
import { collapse } from './prisma-attr-parse.mjs';

export function structuralResult(expected, actual, options, allow, reverseAllow) {
  const enums = parse(expected).enums;
  const publicFact = (d) =>
    d.object.startsWith('public.') ||
    (enums.has(d.object) && !enums.get(d.object).idx.includes('@@schema("auth")'));
  const result = diff(expected, actual, options);
  const forward = result.forward.filter(publicFact);
  const reverse = result.reverse.filter((d) => d.kind === 'extra_table' && publicFact(d));
  const live = new Set(forward.map(allowKey));
  const reverseLive = new Set(reverse.map((d) => `${d.kind} ${d.object}`));
  return {
    blocking: forward.filter((d) => !allow.has(allowKey(d))),
    stale: [...allow].filter((line) => !live.has(line)),
    extra: reverse.filter((d) => !reverseAllow.has(`${d.kind} ${d.object}`)),
    staleReverse: [...reverseAllow].filter(
      (line) => line.startsWith('extra_table public.') && !reverseLive.has(line)
    ),
  };
}

export function requireStructural(result) {
  assert.deepEqual(
    result,
    { blocking: [], stale: [], extra: [], staleReverse: [] },
    'public structural Prisma drift (canonical allowlists unchanged)'
  );
}

export async function structuralComparison(db, url, root) {
  const work = mkdtempSync(join(tmpdir(), 'pg-migration-prisma-'));
  try {
  const schema = join(work, 'schema.prisma');
  writeFileSync(
    schema,
    'datasource db {\n provider = "postgresql"\n schemas = ["auth", "public"]\n}\n'
  );
  const config = join(work, 'prisma.config.mjs');
  const configModule = pathToFileURL(join(root, 'backend/node_modules/prisma/config.js')).href;
  writeFileSync(
    config,
    `import { defineConfig } from ${JSON.stringify(configModule)};\n` +
      `export default defineConfig({schema:${JSON.stringify(schema)},datasource:{url:${JSON.stringify(url)}}});\n`
  );
  const pulled = spawnSync(
    join(root, 'backend/node_modules/.bin/prisma'),
    ['db', 'pull', '--config', config],
    {
      cwd: work,
      encoding: 'utf8',
      timeout: 120000,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        TMPDIR: tmpdir(),
        PRISMA_HIDE_UPDATE_MESSAGE: 'true',
      },
    }
  );
  assert.equal(pulled.status, 0, `isolated Prisma db pull: ${pulled.stderr}`);
  const constraints = await db.query(`SELECT
    cn.nspname || '.' || cc.relname || '(' || ch.cols || ')->' ||
      pn.nspname || '.' || pc.relname || '(' || pa.cols || ')' AS identity,
    c.confdeltype, c.confupdtype, sn.cols AS null_columns
    FROM pg_constraint c
    JOIN pg_class cc ON cc.oid=c.conrelid JOIN pg_namespace cn ON cn.oid=cc.relnamespace
    JOIN pg_class pc ON pc.oid=c.confrelid JOIN pg_namespace pn ON pn.oid=pc.relnamespace
    JOIN LATERAL (SELECT string_agg(a.attname, ',' ORDER BY k.ord) AS cols
      FROM unnest(c.conkey) WITH ORDINALITY k(attnum,ord)
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum) ch ON true
    JOIN LATERAL (SELECT string_agg(a.attname, ',' ORDER BY k.ord) AS cols
      FROM unnest(c.confkey) WITH ORDINALITY k(attnum,ord)
      JOIN pg_attribute a ON a.attrelid=c.confrelid AND a.attnum=k.attnum) pa ON true
    LEFT JOIN LATERAL (SELECT string_agg(a.attname, ',' ORDER BY k.ord) AS cols
      FROM unnest(c.confdelsetcols) WITH ORDINALITY k(attnum,ord)
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum) sn ON true
    WHERE c.contype='f' AND cn.nspname IN ('public','auth')`);
  const fkActions = new Map();
  const setNullColumns = new Map();
  for (const row of constraints.rows) {
    const key = collapse(row.identity);
    if (!fkActions.has(key)) fkActions.set(key, []);
    fkActions.get(key).push(`del=${FK_ACTION[row.confdeltype]} upd=${FK_ACTION[row.confupdtype]}`);
    if (row.null_columns) {
      if (!setNullColumns.has(key)) setNullColumns.set(key, []);
      setNullColumns.get(key).push(row.null_columns.split(','));
    }
  }
  const allowlist = (name) =>
    new Set(
      readFileSync(join(root, 'scripts', name), 'utf8')
        .split('\n')
        .map((line) => collapse(line.replace(/#.*$/, '').trim()))
        .filter(Boolean)
    );
  const result = structuralResult(
    readFileSync(join(root, 'backend/prisma/schema.prisma'), 'utf8'),
    readFileSync(schema, 'utf8'),
    { fkActions, setNullColumns },
    allowlist('migration-replay-known-divergence.txt'),
    allowlist('migration-replay-known-reverse-tables.txt')
  );
  writeFileSync(join(work, 'structural-result.json'), JSON.stringify(result, null, 2));
  console.log(
    `STRUCTURAL: blocking=${result.blocking.length} stale_allow=${result.stale.length} new_reverse_tables=${result.extra.length} stale_reverse=${result.staleReverse.length}; diagnostics=${work}`
  );
  requireStructural(result);
  console.log(
    `PASS: real PG public Prisma structural comparison (${constraints.rows.length} catalog FK actions; canonical shrink-only allowlists)`
  );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
