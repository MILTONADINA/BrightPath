/**
 * Restore rehearsal: synthetic artifacts. Builds a fake-data database inside a
 * throwaway container, dumps it with the exact flags of the nightly workflow
 * and returns the plain SQL, so --selftest and the tests exercise the real
 * artifact shape without any production data. Every value is fabricated;
 * canary strings let the tests prove nothing leaks into a receipt.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createWriteStream, rmdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { childEnv, RehearsalError } from './restore-rehearsal-runner.mjs';

export const SYNTHETIC_LEDGER_HEAD = '20260726140338';

/**
 * Deterministic structure, random canaries. `tables` is the number of tiny
 * RLS-enabled tables (the nightly floor is 100 CREATE TABLE statements);
 * `blobRows` pads the dump above the 100 KiB compressed floor with data that
 * does not compress away.
 */
export function syntheticSql({ tables = 120, blobRows = 1200, withoutRls = false, bffActive = 0, suffix }) {
  const lines = [
    'CREATE SCHEMA IF NOT EXISTS supabase_migrations;',
    'CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (version text PRIMARY KEY, name text);',
    `INSERT INTO supabase_migrations.schema_migrations(version, name) VALUES ('${SYNTHETIC_LEDGER_HEAD}', 'synthetic-ledger-head') ON CONFLICT DO NOTHING;`,
    'CREATE TABLE public.tenants (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, contact_email text UNIQUE);',
    'ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;',
    `INSERT INTO public.tenants(name, contact_email) VALUES ('Synthetic School One', 'canary.${suffix}.one@example.invalid'), ('Synthetic School Two', 'canary.${suffix}.two@example.invalid'), ('Synthetic School Three', 'canary.${suffix}.three@example.invalid');`,
    `DO $$ BEGIN FOR i IN 1..${tables} LOOP
       EXECUTE format('CREATE TABLE public.syn_t%s (id int PRIMARY KEY, note text)', lpad(i::text, 4, '0'));
       EXECUTE format('ALTER TABLE public.syn_t%s ENABLE ROW LEVEL SECURITY', lpad(i::text, 4, '0'));
       EXECUTE format('INSERT INTO public.syn_t%s SELECT g, ''row '' || g FROM generate_series(1, 5) g', lpad(i::text, 4, '0'));
     END LOOP; END $$;`,
    'CREATE TABLE public.syn_blob (id serial PRIMARY KEY, payload text NOT NULL);',
    'ALTER TABLE public.syn_blob ENABLE ROW LEVEL SECURITY;',
    `INSERT INTO public.syn_blob(payload) SELECT (SELECT string_agg(md5(random()::text || g::text || k::text), '') FROM generate_series(1, 19) k) FROM generate_series(1, ${blobRows}) g;`,
  ];
  if (withoutRls) lines.push('CREATE TABLE public.syn_no_rls (id int PRIMARY KEY);');
  if (bffActive > 0) {
    lines.push(
      'CREATE TABLE public.bff_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), state text NOT NULL);',
      'ALTER TABLE public.bff_sessions ENABLE ROW LEVEL SECURITY;',
      `INSERT INTO public.bff_sessions(state) SELECT 'ACTIVE' FROM generate_series(1, ${bffActive});`,
      "INSERT INTO public.bff_sessions(state) VALUES ('REVOKED');",
    );
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Build a synthetic dump. Returns the plain SQL (marker line included, exactly
 * as the proposed nightly workflow writes it) and the facts a correct restore
 * must reproduce.
 */
export async function buildSyntheticDump({ docker, image, imageInfo, options = {}, now = () => new Date() }) {
  const suffix = randomBytes(5).toString('hex');
  const spec = { tables: 120, blobRows: 1200, withoutRls: false, bffActive: 0, ...options };
  // The name exists before `docker run`, so the finally block can always remove it.
  const target = docker.newTarget({ imageEnv: imageInfo.env });
  try {
    await docker.startTarget(target, { image, tmpfsSize: '1g' });
    await docker.waitReady(target, 120);
    const setup = await docker.restore(target, Readable.from([syntheticSql({ ...spec, suffix })]));
    if (setup.code !== 0 || setup.errorsTotal > 0 || setup.streamError) {
      throw new RehearsalError('synthetic-build-failed', 'the synthetic database could not be created');
    }
    const startedAt = now().toISOString();
    const { stream, exited } = docker.dump(target);
    const chunks = [Buffer.from(`-- brightpath-backup-started-at: ${startedAt}\n`)];
    for await (const chunk of stream) chunks.push(chunk);
    if ((await exited) !== 0) throw new RehearsalError('synthetic-build-failed', 'pg_dump of the synthetic database failed');
    const sql = Buffer.concat(chunks);
    const createTableStatements = sql
      .toString('utf8')
      .split('\n')
      .filter((line) => line.startsWith('CREATE TABLE ')).length;
    return {
      sql,
      startedAt,
      canaries: [`canary.${suffix}.one@example.invalid`, `canary.${suffix}.two@example.invalid`, `canary.${suffix}.three@example.invalid`],
      expected: {
        counts: { 'public.tenants': 3, 'public.syn_blob': spec.blobRows },
        ledgerHead: SYNTHETIC_LEDGER_HEAD,
        createTableStatements,
        rlsDisabled: spec.withoutRls ? 1 : 0,
        bffActive: spec.bffActive > 0 ? spec.bffActive : null,
      },
    };
  } finally {
    await docker.remove(target.name);
  }
}

/**
 * Write `sql` as a gzip file, or as a gpg-encrypted gzip: symmetric when a
 * passphrase is given, public-key when a recipient fingerprint is given (the
 * plaintext gzip never touches the disk in either case).
 */
export async function writeArtifact({ sql, dir, fileName, passphrase = null, recipient = null, env = process.env }) {
  const path = join(dir, fileName);
  const source = Readable.from([sql]);
  if (!passphrase && !recipient) {
    await pipeline(source, createGzip(), createWriteStream(path, { mode: 0o600, flags: 'wx' }));
    return path;
  }
  const mode = recipient
    ? ['--trust-model', 'always', '--recipient', recipient, '--encrypt']
    : ['--pinentry-mode', 'loopback', '--passphrase-fd', '3', '--symmetric', '--cipher-algo', 'AES256'];
  const child = spawn(
    'gpg',
    ['--batch', '--yes', '--quiet', '--no-tty', ...mode, '--compress-algo', 'none', '--output', path],
    { env: childEnv(env), stdio: ['pipe', 'ignore', 'ignore', ...(passphrase ? ['pipe'] : [])] },
  );
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  if (passphrase) child.stdio[3].end(`${passphrase}\n`);
  await pipeline(source, createGzip(), child.stdin).catch(() => undefined);
  if ((await exited) !== 0) throw new RehearsalError('synthetic-build-failed', 'gpg could not encrypt the synthetic artifact');
  return path;
}

/** Remove exactly the named files and then the (now empty) directory. */
export function removeArtifacts(dir, names) {
  for (const name of names) {
    try {
      unlinkSync(join(dir, name));
    } catch {
      /* already gone */
    }
  }
  try {
    rmdirSync(dir);
  } catch {
    /* not empty or already gone: leave it, never recurse */
  }
}
