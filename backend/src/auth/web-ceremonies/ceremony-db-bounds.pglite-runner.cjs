// Whole committed migration chain; synthetic rows, no application environment or network.
const { resolve } = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const root = resolve(__dirname, '../../../..');

async function main() {
  const { replayChain } = await import(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'));
  const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
  const out = { migrations: files.length, replayFailures: failures, probes: {} };
  try {
    const user = randomUUID();
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [user, 'bounds@example.test']);
    const insert = async (purpose, seconds, attempts) => {
      const digest = createHash('sha256').update(randomUUID()).digest('hex');
      try {
        const result = await db.query(`INSERT INTO public.bff_ceremony_links
          (user_id, purpose, token_digest, origin, created_at, expires_at, claim_attempts, invalidated_at)
          VALUES ($1, $2, $3, 'https://example.test', '2026-11-28T00:00:00Z',
            '2026-11-28T00:00:00Z'::timestamptz + $4 * interval '1 second', $5, now())
          RETURNING claim_attempts, extract(epoch FROM expires_at - created_at)::int AS seconds`,
          [user, purpose, digest, seconds, attempts]);
        return { row: result.rows[0], code: null, constraint: null };
      } catch (error) {
        return { row: null, code: error.code, constraint: error.constraint };
      }
    };
    for (const [key, purpose, ceiling, attempts] of [
      ['recoveryLinkSeconds', 'RECOVERY', 1800, false],
      ['setupLinkSeconds', 'SETUP', 259200, false],
      ['ceremonyClaimAttempts', 'RECOVERY', 3, true],
    ]) {
      out.probes[key] = {
        ceiling,
        at: await insert(purpose, attempts ? 1 : ceiling, attempts ? ceiling : 0),
        above: await insert(purpose, attempts ? 1 : ceiling + 1, attempts ? ceiling + 1 : 0),
      };
    }
  } finally {
    await db.close();
  }
  process.stdout.write(JSON.stringify(out));
}
main().catch((error) => {
  process.stdout.write(JSON.stringify({ fatal: String(error.stack ?? error) }));
  process.exitCode = 1;
});
