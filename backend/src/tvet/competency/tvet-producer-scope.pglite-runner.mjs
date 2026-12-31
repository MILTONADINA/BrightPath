// J160/J162 (feature 91 FR-017..FR-021): a PGlite session for the producer SQL.
// One JSON request per stdin line { id, text, values? }; one JSON reply per
// stdout line { id, rows } or { id, error }. A request without values runs as a
// multi-statement script. Jest cannot load PGlite in-process (see
// auth-abuse-budget.pglite-runner.mjs). Reads no file.
import { createInterface } from 'node:readline';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const reply = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

for await (const line of createInterface({ input: process.stdin })) {
  const { id, text, values } = JSON.parse(line);
  try {
    if (values) reply({ id, rows: (await db.query(text, values)).rows });
    else {
      await db.exec(text);
      reply({ id, rows: [] });
    }
  } catch (error) {
    reply({ id, error: error.message });
  }
}
await db.close();
