// Database-half proof support: jest cannot load PGlite, so the statements run
// here, in a child process, after the whole committed migration chain.
// stdin: JSON array of SQL strings; stdout: { failures, results } with one
// { rows } | { error, code } per statement.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const statements = JSON.parse(
  await new Promise((resolve) => {
    let buf = '';
    process.stdin.on('data', (c) => (buf += c));
    process.stdin.on('end', () => resolve(buf));
  }),
);
const { db, failures } = await replayChain(
  join(
    fileURLToPath(new URL('.', import.meta.url)),
    '../../../supabase/migrations',
  ),
);
const results = [];
for (const sql of statements) {
  try {
    results.push({ rows: (await db.exec(sql)).flatMap((r) => r.rows) });
  } catch (error) {
    results.push({ error: String(error.message), code: error.code ?? null });
  }
}
await db.close();
process.stdout.write(JSON.stringify({ failures, results }));
