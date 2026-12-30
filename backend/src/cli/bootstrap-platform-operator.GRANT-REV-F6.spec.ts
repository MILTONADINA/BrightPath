import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bootstrapDatabaseUrl,
  isLocalBootstrapHost,
  runBootstrapCli,
} from './bootstrap-platform-operator';
import {
  grantStoreFake,
  OPERATOR,
} from '../auth/role-grants/role-grants.spec-helper';

/**
 * Grant-rewire review F6: the bootstrap CLI never loads backend/.env, needs an
 * explicitly named database on a loopback/Docker-internal host (or the exact
 * BRIGHTPATH_ALLOW_BOOTSTRAP_HOST), the --i-understand-local-only flag, and an
 * active target profile.
 */
const LOCAL = 'postgresql://postgres@127.0.0.1:54322/postgres';
const REMOTE = 'postgresql://postgres@db.example-pooler.test:5432/postgres';
const FLAG = '--i-understand-local-only';
const BASE = ['--principal', OPERATOR, '--reason', 'first operator'];

function harness(env: Record<string, string | undefined>) {
  const db = grantStoreFake();
  db.profiles.rows.push({
    id: OPERATOR,
    tenant_id: null,
    status: 'active',
    email: 'operator@example.test',
  });
  const err: string[] = [];
  const createClient = jest.fn((_url: string) => ({
    client: db as never,
    close: jest.fn(async () => undefined),
  }));
  const run = (argv: string[]) =>
    runBootstrapCli(argv, {
      createClient,
      out: () => undefined,
      err: (l) => err.push(l),
      environment: { NODE_ENV: 'development', ...env },
    });
  return { db, err, createClient, run };
}

describe('GRANT-REV-F6 the bootstrap CLI targets only an explicitly named local database', () => {
  it('GRANT-REV-F6-1 the CLI source never loads a .env file implicitly', () => {
    const source = readFileSync(
      join(__dirname, 'bootstrap-platform-operator.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/dotenv/);
  });

  it('GRANT-REV-F6-2 without --i-understand-local-only nothing connects', async () => {
    const h = harness({ DATABASE_URL: LOCAL });
    expect(await h.run(BASE)).toBe(1);
    expect(h.err.join('\n')).toMatch(/--i-understand-local-only/);
    expect(h.createClient).not.toHaveBeenCalled();
  });

  it('GRANT-REV-F6-3 with no DATABASE_URL in the environment and no --database-url-env, nothing connects', async () => {
    const h = harness({});
    expect(await h.run([...BASE, FLAG])).toBe(1);
    expect(h.err.join('\n')).toMatch(/name the database explicitly/);
    expect(h.createClient).not.toHaveBeenCalled();
  });

  it('GRANT-REV-F6-4 --database-url-env NAME selects that variable, never DATABASE_URL; an unset NAME refuses', async () => {
    const h = harness({ DATABASE_URL: REMOTE, BOOTSTRAP_DB: LOCAL });
    expect(
      await h.run([...BASE, FLAG, '--database-url-env', 'BOOTSTRAP_DB']),
    ).toBe(0);
    expect(h.createClient).toHaveBeenCalledWith(LOCAL);
    const unset = harness({ DATABASE_URL: LOCAL });
    expect(
      await unset.run([...BASE, FLAG, '--database-url-env', 'MISSING_DB']),
    ).toBe(1);
    expect(
      await unset.run([...BASE, FLAG, '--database-url-env', 'not-an-env']),
    ).toBe(1);
    expect(unset.createClient).not.toHaveBeenCalled();
  });

  it('GRANT-REV-F6-5 a non-local host is refused unless BRIGHTPATH_ALLOW_BOOTSTRAP_HOST names that exact host', async () => {
    const refused = harness({ DATABASE_URL: REMOTE });
    expect(await refused.run([...BASE, FLAG])).toBe(1);
    expect(refused.err.join('\n')).toMatch(/not loopback or Docker-internal/);
    const wrongAllow = harness({
      DATABASE_URL: REMOTE,
      BRIGHTPATH_ALLOW_BOOTSTRAP_HOST: 'example-pooler.test',
    });
    expect(await wrongAllow.run([...BASE, FLAG])).toBe(1);
    expect(refused.createClient).not.toHaveBeenCalled();
    expect(wrongAllow.createClient).not.toHaveBeenCalled();
    const allowed = harness({
      DATABASE_URL: REMOTE,
      BRIGHTPATH_ALLOW_BOOTSTRAP_HOST: 'db.example-pooler.test',
    });
    expect(await allowed.run([...BASE, FLAG])).toBe(0);
    expect(allowed.createClient).toHaveBeenCalledWith(REMOTE);
  });

  it.each([
    'localhost',
    '127.0.0.1',
    '127.1.2.3',
    '[::1]',
    'host.docker.internal',
  ])('GRANT-REV-F6-6 %s is a local host', (host) => {
    expect(isLocalBootstrapHost(host)).toBe(true);
    expect(
      bootstrapDatabaseUrl([], {
        DATABASE_URL: `postgresql://u@${host}:5432/d`,
      }),
    ).toHaveProperty('url');
  });

  it.each([
    '10.0.0.5',
    'db',
    'localhost.example.test',
    '127.0.0.1.example.test',
    'aws-0-eu.pooler.supabase.com',
  ])('GRANT-REV-F6-7 %s is not a local host', (host) => {
    expect(isLocalBootstrapHost(host)).toBe(false);
  });

  it('GRANT-REV-F6-8 a disabled target profile is refused and nothing is written', async () => {
    const h = harness({ DATABASE_URL: LOCAL });
    h.db.profiles.rows.find((p) => p.id === OPERATOR)!.status = 'disabled';
    expect(await h.run([...BASE, FLAG])).toBe(1);
    expect(h.err.join('\n')).toMatch(/disabled, archived or not active/);
    expect(h.db.access_grants.rows).toHaveLength(0);
  });
});
