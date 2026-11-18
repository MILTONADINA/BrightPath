// SCALE-4 test support: jest cannot load PGlite (it needs
// --experimental-vm-modules), so specs run statements here in a child process.
// stdin: JSON array of { sql, values? }; stdout: JSON array of { rows } | { error }.
import { PGlite } from '@electric-sql/pglite';

const input = JSON.parse(await new Promise((resolve) => {
  let buf = '';
  process.stdin.on('data', (c) => (buf += c));
  process.stdin.on('end', () => resolve(buf));
}));
const db = new PGlite();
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
