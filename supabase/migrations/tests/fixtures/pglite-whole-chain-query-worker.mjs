// Line-delimited JSON query worker over a WHOLE-CHAIN PGlite database: every
// committed migration in supabase/migrations is replayed (with the Supabase
// substrate stub of scripts/lib/pglite-whole-chain-replay.mjs) before the first
// request is answered. Jest cannot import PGlite in-process, so backend
// repo-contract specs that must run real SQL against the real schema talk to
// this worker over stdio.
// First line written: {"ready": true, "files": N, "failures": [...]}.
// Request:  {"id": 1, "kind": "exec" | "query", "sql": "...", "params": [...]}
// Response: {"id": 1, "rows": [...]} | {"id": 1, "error": "message", "code": "SQLSTATE"}
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';

const migrations = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { db, files, failures } = await replayChain(migrations);
process.stdout.write(`${JSON.stringify({ ready: true, files: files.length, failures })}\n`);

const lines = createInterface({ input: process.stdin });
let chain = Promise.resolve();

lines.on('line', (line) => {
  chain = chain.then(async () => {
    const request = JSON.parse(line);
    try {
      if (request.kind === 'exec') {
        await db.exec(request.sql);
        process.stdout.write(`${JSON.stringify({ id: request.id, rows: [] })}\n`);
        return;
      }
      const result = await db.query(request.sql, request.params ?? []);
      process.stdout.write(
        `${JSON.stringify({ id: request.id, rows: result.rows, affected: result.affectedRows ?? 0 })}\n`,
      );
    } catch (error) {
      process.stdout.write(
        `${JSON.stringify({ id: request.id, error: String(error?.message ?? error), code: error?.code })}\n`,
      );
    }
  });
});

lines.on('close', () => {
  chain.then(() => db.close()).then(() => process.exit(0));
});
