// Runs statements on an in-process PostgreSQL, outside Jest's module sandbox.
// stdin: [{ text, values }]; stdout: the rows of each statement, in order.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const statements = JSON.parse(readFileSync(0, 'utf8'));
const db = new PGlite();
const results = [];
for (const { text, values } of statements)
  results.push((await db.query(text, values ?? [])).rows);
await db.close();
process.stdout.write(JSON.stringify(results));
