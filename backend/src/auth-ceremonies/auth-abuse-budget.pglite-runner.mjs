// G3.5 / INV-SEC-083 support: runs the statements that AuthAbuseBudgetService
// emits against a PGlite engine. stdin: JSON { ddl, statements: [{ text, values }] };
// stdout: JSON { counts, stored }. Reads no file: the DDL is passed in and is
// pinned to the migration by the gate-83 contract (auth-abuse-budget.ddl.test.mjs).
//
// Every statement is issued before any is awaited, so the engine receives them
// interleaved on ONE connection. This is interleaving, not multi-connection
// concurrency: PGlite is a single in-process backend.
import { PGlite } from '@electric-sql/pglite';

const input = JSON.parse(
  await new Promise((resolve) => {
    let buf = '';
    process.stdin.on('data', (chunk) => (buf += chunk));
    process.stdin.on('end', () => resolve(buf));
  }),
);

const db = new PGlite();
try {
  await db.exec(input.ddl);
  const results = await Promise.all(
    input.statements.map((statement) =>
      db.query(statement.text, statement.values),
    ),
  );
  const counts = results.map((result) => Number(result.rows[0].count));
  const stored = await db.query(
    'SELECT count FROM public.auth_abuse_budgets ORDER BY count',
  );
  process.stdout.write(
    JSON.stringify({
      counts,
      stored: stored.rows.map((row) => Number(row.count)),
    }),
  );
} finally {
  await db.close();
}
