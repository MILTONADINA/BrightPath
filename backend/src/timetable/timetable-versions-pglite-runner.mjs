// Feature 89 database-half test support: jest cannot load PGlite (it needs
// --experimental-vm-modules), so specs run statements here in a child process.
// stdin: JSON array of { sql, values? } | { file }; stdout: JSON array of
// { rows } | { error, code }. A step without `values` goes through exec(), so it
// may hold a whole multi-statement migration file.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const input = JSON.parse(
  await new Promise((resolve) => {
    let buf = '';
    process.stdin.on('data', (c) => (buf += c));
    process.stdin.on('end', () => resolve(buf));
  }),
);
// btree_gist supplies the gist equality operators the timetable reservations
// EXCLUDE constraint needs (the migration also asks for it itself).
const db = new PGlite({ extensions: { btree_gist } });
const out = [];
for (const step of input) {
  try {
    const sql = step.file ? await readFile(step.file, 'utf8') : step.sql;
    if (step.values) out.push({ rows: (await db.query(sql, step.values)).rows });
    else out.push({ rows: (await db.exec(sql)).flatMap((r) => r.rows) });
  } catch (error) {
    out.push({ error: String(error?.message ?? error), code: error?.code ?? null });
  }
}
await db.close();
process.stdout.write(JSON.stringify(out));
