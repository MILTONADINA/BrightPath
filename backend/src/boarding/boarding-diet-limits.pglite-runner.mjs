// Feature 06 FR-014 support: runs the statement BoardingCateringService emits
// against a PGlite engine. stdin: JSON { ddl, text, values }; stdout: the rows.
// Reads no file: the schema and seed rows are passed in.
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
  const result = await db.query(input.text, input.values);
  process.stdout.write(
    JSON.stringify(result.rows, (_key, value) =>
      typeof value === 'bigint' ? Number(value) : value,
    ),
  );
} finally {
  await db.close();
}
