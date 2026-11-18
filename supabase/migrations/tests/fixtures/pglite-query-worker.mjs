// Line-delimited JSON query worker over in-process Postgres (PGlite).
// Jest cannot import PGlite in-process (it needs --experimental-vm-modules), so
// backend specs that must execute real SQL talk to this worker over stdio.
// Request:  {"id": 1, "kind": "exec" | "query", "sql": "...", "params": [...]}
// Response: {"id": 1, "rows": [...]} | {"id": 1, "error": "message"}
import { createInterface } from 'node:readline';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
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
        `${JSON.stringify({ id: request.id, rows: result.rows })}\n`,
      );
    } catch (error) {
      process.stdout.write(
        `${JSON.stringify({ id: request.id, error: String(error?.message ?? error) })}\n`,
      );
    }
  });
});

lines.on('close', () => {
  chain.then(() => db.close()).then(() => process.exit(0));
});
