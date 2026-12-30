// Child process for course-enrolments-db.repo-contract.test.ts. Replays every
// committed migration before the one under test into one in-process PostgreSQL,
// seeds rows that already exist, applies the migration under test and the later
// files of its reserved block, then runs the steps in order. PGlite is ESM, so jest cannot load it in its own process.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const input = JSON.parse(readFileSync(0).toString('utf8'));
const { migrationsDir, migration, before, steps } = input;

const { db, files, failures } = await replayChain(migrationsDir, {
  upTo: `${migration.slice(0, 14)}`,
});

/** Required columns without a default get a placeholder of their type. */
async function placeholders(table) {
  const { rows } = await db.query(
    `SELECT column_name, data_type, udt_name, character_maximum_length
       FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
        AND is_nullable = 'NO' AND column_default IS NULL`,
    [table],
  );
  const out = {};
  for (const column of rows) {
    if (column.data_type === 'USER-DEFINED') {
      const labels = await db.query(
        `SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
          WHERE t.typname = $1 ORDER BY e.enumsortorder LIMIT 1`,
        [column.udt_name],
      );
      out[column.column_name] = labels.rows[0]?.enumlabel;
    } else if (column.udt_name === 'uuid')
      out[column.column_name] = randomUUID();
    else if (/^int|numeric|float/.test(column.udt_name))
      out[column.column_name] = 1;
    else if (column.udt_name === 'bool') out[column.column_name] = false;
    else if (/date|timestamp/.test(column.udt_name))
      out[column.column_name] = '2026-01-01';
    else if (/json/.test(column.udt_name)) out[column.column_name] = '{}';
    else
      out[column.column_name] = randomUUID().slice(
        0,
        column.character_maximum_length ?? 36,
      );
  }
  return out;
}

async function run(step) {
  if (step.insert) {
    const row = {
      ...(step.fill ? await placeholders(step.insert) : {}),
      ...step.row,
    };
    const names = Object.keys(row);
    return db.query(
      `INSERT INTO public.${step.insert} (${names.join(', ')})
       VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')})`,
      Object.values(row),
    );
  }
  if (step.values) return db.query(step.sql, step.values);
  const results = await db.exec(step.sql);
  return results[results.length - 1] ?? {};
}

async function all(list) {
  const out = [];
  for (const step of list) {
    try {
      const result = await run(step);
      out.push({ label: step.label, rows: result.rows ?? [] });
    } catch (error) {
      out.push({ label: step.label, error: String(error.message) });
      try {
        await db.exec('ROLLBACK');
      } catch {
        // no open transaction
      }
    }
  }
  return out;
}

const seeded = await all(before);
const block = readdirSync(migrationsDir)
  .filter((name) => name.startsWith(migration.slice(0, 12)))
  .filter((name) => name.endsWith('.sql') && name >= migration)
  .sort();
let applied = null;
for (const name of block) {
  try {
    await db.exec(readFileSync(join(migrationsDir, name), 'utf8'));
  } catch (error) {
    applied = `${name}: ${error.message}`;
    break;
  }
}
const results = await all(steps);
process.stdout.write(
  JSON.stringify({
    replayed: files.length,
    failures,
    seeded,
    applied,
    results,
  }),
);
await db.close();
