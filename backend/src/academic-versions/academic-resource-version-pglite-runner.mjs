// FR-038 test support: jest cannot load PGlite (it needs
// --experimental-vm-modules), so the booking specs run SQL here in a child
// process, with btree_gist for the real timetable reservation constraint.
// stdin: JSON array of { sql, values? }; stdout: JSON array of { rows } | { error }.
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const input = JSON.parse(
  await new Promise((resolve) => {
    let buf = '';
    process.stdin.on('data', (chunk) => (buf += chunk));
    process.stdin.on('end', () => resolve(buf));
  }),
);
const db = new PGlite({ extensions: { btree_gist } });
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
