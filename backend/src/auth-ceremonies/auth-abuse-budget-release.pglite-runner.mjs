// INV-SEC-123 support: runs the exact statements AuthAbuseBudgetService emits
// for a charge and for a give-back, IN ORDER, against a PGlite engine.
// stdin: JSON { ddl, statements: [{ text, values, kind }] }; the Date values
// travel as ISO strings tagged `{ "$date": ... }`. stdout: JSON
// { steps: [{ kind, rows }], stored: [count...] }.
import { PGlite } from '@electric-sql/pglite';

const revive = (v) =>
  v && typeof v === 'object' && '$date' in v ? new Date(v.$date) : v;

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
  const steps = [];
  let lastWindow = null;
  for (const statement of input.statements) {
    const values = statement.values.map((v) =>
      v === '$LAST_WINDOW' ? lastWindow : revive(v),
    );
    const result = await db.query(statement.text, values);
    if (statement.kind === 'charge') lastWindow = result.rows[0].window_start;
    steps.push({
      kind: statement.kind,
      rows: result.rows.map((r) => ({
        count: r.count === undefined ? undefined : Number(r.count),
        retry:
          r.retry_after_seconds === undefined
            ? undefined
            : Number(r.retry_after_seconds),
      })),
    });
  }
  const stored = await db.query(
    'SELECT count FROM public.auth_abuse_budgets ORDER BY count',
  );
  process.stdout.write(
    JSON.stringify({ steps, stored: stored.rows.map((r) => Number(r.count)) }),
  );
} finally {
  await db.close();
}
