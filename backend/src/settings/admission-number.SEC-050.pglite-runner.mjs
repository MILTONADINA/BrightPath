// SEC-050: execute actual emitted SQL, not a fabricated counter response.
import { PGlite } from '@electric-sql/pglite';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const { ddl, statements } = JSON.parse(input);
const db = new PGlite();
try {
  await db.exec(ddl);
  let rows = [];
  for (const statement of statements) {
    rows = (await db.query(statement.text, statement.values)).rows;
  }
  process.stdout.write(JSON.stringify(rows));
} finally {
  await db.close();
}
