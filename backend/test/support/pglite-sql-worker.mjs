// Child process that hosts one in-process PostgreSQL (pglite). Jest cannot load
// pglite itself (it needs --experimental-vm-modules), so specs talk to this
// worker over newline-delimited JSON on stdin/stdout.
import { createInterface } from 'node:readline';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

for await (const line of createInterface({ input: process.stdin })) {
  const { id, op, text, values } = JSON.parse(line);
  try {
    if (op === 'exec') {
      await db.exec(text);
      send({ id, rows: [] });
    } else {
      const res = await db.query(text, values ?? []);
      send({ id, rows: res.rows });
    }
  } catch (error) {
    send({ id, error: String(error?.message ?? error) });
  }
}
await db.close();
