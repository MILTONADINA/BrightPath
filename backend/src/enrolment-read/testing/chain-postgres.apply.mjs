/**
 * TEST support: apply the whole committed migration chain to the empty, local,
 * test-owned PostgreSQL database named by TARGET_URL. Does nothing when the
 * chain is already there.
 */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { Client } = require('pg');
const { replayChain } = await import(
  pathToFileURL(process.env.PGLITE_REPLAY_MODULE).href
);

const client = new Client({ connectionString: process.env.TARGET_URL });
await client.connect();
try {
  const present = await client.query(
    "SELECT to_regclass('public.enrolment_memberships') AS found",
  );
  if (!present.rows[0].found) {
    const { failures } = await replayChain(process.env.MIGRATIONS_DIR, {
      database: { exec: (sql) => client.query(sql) },
    });
    if (failures.length > 0) {
      console.error(JSON.stringify(failures.slice(0, 5)));
      process.exitCode = 1;
    }
  }
} finally {
  await client.end();
}
