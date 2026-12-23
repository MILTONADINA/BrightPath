// SEC-120 support: runs one statement of the ceiling lift on a PGlite engine
// over a seeded auth.users table. stdin: JSON { users, text, values };
// stdout: JSON array of the returned rows.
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
  await db.exec(
    'CREATE SCHEMA auth; CREATE TABLE auth.users ' +
      '(id uuid PRIMARY KEY, email varchar(255), deleted_at timestamptz);',
  );
  for (const user of input.users) {
    await db.query(
      'INSERT INTO auth.users (id, email, deleted_at) VALUES ($1, $2, $3)',
      [user.id, user.email, user.deletedAt ?? null],
    );
  }
  const result = await db.query(input.text, input.values);
  process.stdout.write(JSON.stringify(result.rows));
} finally {
  await db.close();
}
