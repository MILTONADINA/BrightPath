// Feature 59 FR-017 test support: jest cannot load PGlite (it needs
// --experimental-vm-modules), so the proof runs its statements here in a child
// process. stdin: JSON array of { sql, values? }; stdout: JSON array of
// { rows } | { error }. Each step is its own implicit transaction, so a step
// that the database refuses (append-only trigger, CHECK, CAS guard) reports
// { error } and the following step still runs.
import { PGlite } from '@electric-sql/pglite';

const input = JSON.parse(
  await new Promise((resolve) => {
    let buf = '';
    process.stdin.on('data', (chunk) => (buf += chunk));
    process.stdin.on('end', () => resolve(buf));
  }),
);
const db = new PGlite();
const out = [];
for (const step of input) {
  try {
    if (step.values) {
      out.push({ rows: (await db.query(step.sql, step.values)).rows });
    } else {
      out.push({ rows: (await db.exec(step.sql)).flatMap((r) => r.rows) });
    }
  } catch (error) {
    out.push({ error: String(error?.message ?? error) });
  }
}
await db.close();
process.stdout.write(JSON.stringify(out));
