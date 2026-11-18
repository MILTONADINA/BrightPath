// SCALE-4 test support: jest cannot load PGlite (it needs
// --experimental-vm-modules), so specs run statements here in a child process.
// stdin: JSON array of { sql, values? }; stdout: JSON array of { rows } | { error }.
import { PGlite } from '@electric-sql/pglite';

const input = JSON.parse(await new Promise((resolve) => {
  let buf = '';
  process.stdin.on('data', (c) => (buf += c));
  process.stdin.on('end', () => resolve(buf));
}));
// PGLITE_EXTENSIONS=pg_trgm loads that contrib extension (SCALE-3 trigram proof).
const extensions = {};
for (const name of (process.env.PGLITE_EXTENSIONS ?? '').split(',').filter(Boolean)) {
  if (name !== 'pg_trgm') throw new Error(`unsupported extension ${name}`);
  extensions.pg_trgm = (await import('@electric-sql/pglite/contrib/pg_trgm')).pg_trgm;
}
const db = new PGlite({ extensions });
const out = [];
for (const step of input) {
  try {
    if (step.values) out.push({ rows: (await db.query(step.sql, step.values)).rows });
    else out.push({ rows: (await db.exec(step.sql)).flatMap((r) => r.rows) });
  } catch (error) {
    out.push({ error: String(error?.message ?? error) });
  }
}
await db.close();
process.stdout.write(JSON.stringify(out));
