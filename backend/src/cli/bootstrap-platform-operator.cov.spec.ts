import {
  bootstrapDatabaseUrl,
  isLocalBootstrapHost,
  runBootstrapCli,
} from './bootstrap-platform-operator';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';

jest.mock('../auth/role-grants/platform-operator-bootstrap.helper', () => ({
  bootstrapFirstPlatformOperator: jest.fn(),
}));

const boot = bootstrapFirstPlatformOperator as jest.Mock;
const PRINCIPAL = '123e4567-e89b-42d3-a456-426614174000';
const ARGS = [
  '--principal',
  PRINCIPAL,
  '--reason',
  'first operator',
  '--i-understand-local-only',
];
const DEV = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://postgres@127.0.0.1:54322/postgres',
};

/** No provider subject, so a PRINCIPAL_NOT_FOUND outcome stays refused. */
const CLIENT = { auth_users: { findUnique: () => Promise.resolve(null) } };

function run(argv: string[], env: Record<string, string | undefined> = DEV) {
  const out: string[] = [];
  const err: string[] = [];
  const close = jest.fn().mockResolvedValue(undefined);
  const createClient = jest.fn(() => ({ client: CLIENT as never, close }));
  const code = runBootstrapCli(argv, {
    createClient,
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    environment: env,
  });
  return { code, out, err, close, createClient };
}

beforeEach(() => boot.mockReset());

describe('bootstrapDatabaseUrl refusals', () => {
  it('refuses a malformed URL and a URL with no host', () => {
    expect(bootstrapDatabaseUrl([], { DATABASE_URL: 'not a url' })).toEqual({
      refusal: 'refused: the database URL is not a valid URL',
    });
    expect(
      bootstrapDatabaseUrl([], { DATABASE_URL: 'postgresql:///db' }),
    ).toEqual({
      refusal: 'refused: the database URL names no host',
    });
  });

  it('refuses a remote host unless that exact host is explicitly allowed', () => {
    const url = 'postgresql://u@db.example.com:5432/x';
    expect(bootstrapDatabaseUrl([], { DATABASE_URL: url })).toMatchObject({
      refusal: expect.stringContaining('not loopback or Docker-internal'),
    });
    expect(
      bootstrapDatabaseUrl([], {
        DATABASE_URL: url,
        BRIGHTPATH_ALLOW_BOOTSTRAP_HOST: 'other.example.com',
      }),
    ).toHaveProperty('refusal');
    expect(
      bootstrapDatabaseUrl([], {
        DATABASE_URL: url,
        BRIGHTPATH_ALLOW_BOOTSTRAP_HOST: 'db.example.com',
      }),
    ).toEqual({ url });
  });

  it('refuses a bad or unset --database-url-env name', () => {
    expect(
      bootstrapDatabaseUrl(['--database-url-env', 'lower-case'], {}),
    ).toHaveProperty('refusal');
    expect(bootstrapDatabaseUrl(['--database-url-env', 'MY_DB'], {})).toEqual({
      refusal: 'refused: MY_DB is not set in the environment',
    });
    expect(
      bootstrapDatabaseUrl(['--database-url-env', 'MY_DB'], {
        MY_DB: DEV.DATABASE_URL,
      }),
    ).toEqual({
      url: DEV.DATABASE_URL,
    });
    expect(isLocalBootstrapHost('localhost')).toBe(true);
    expect(isLocalBootstrapHost('db.example.com')).toBe(false);
  });
});

describe('runBootstrapCli outcome handling', () => {
  it('reports a thrown Error and a thrown non-Error as a failed bootstrap and still closes the client', async () => {
    boot
      .mockRejectedValueOnce(new Error('connection refused'))
      .mockRejectedValueOnce('plain string');
    const a = run(ARGS);
    expect(await a.code).toBe(1);
    expect(a.err).toEqual(['bootstrap failed: connection refused']);
    expect(a.close).toHaveBeenCalledTimes(1);
    const b = run(ARGS);
    expect(await b.code).toBe(1);
    expect(b.err).toEqual(['bootstrap failed: plain string']);
    expect(b.out).toEqual([]);
  });

  it('prints the grant id on success and a fixed refusal text on a refused outcome', async () => {
    boot
      .mockResolvedValueOnce({ ok: true, grantId: 'g-1' })
      .mockResolvedValueOnce({ ok: false, reason: 'PRINCIPAL_NOT_FOUND' });
    const ok = run(ARGS);
    expect(await ok.code).toBe(0);
    expect(JSON.parse(ok.out[0])).toEqual({ ok: true, grant_id: 'g-1' });
    expect(boot).toHaveBeenCalledWith(CLIENT, {
      principalId: PRINCIPAL,
      reason: 'first operator',
    });
    const no = run(ARGS);
    expect(await no.code).toBe(1);
    expect(no.err).toEqual(['refused: no profile exists for that principal']);
  });

  it('exits 2 with usage when principal or reason is missing and never opens a client', async () => {
    const r = run(['--principal', PRINCIPAL]);
    expect(await r.code).toBe(2);
    expect(r.err[0]).toContain('usage: bootstrap-platform-operator');
    expect(r.createClient).not.toHaveBeenCalled();
  });
});
