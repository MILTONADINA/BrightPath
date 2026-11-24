import {
  runRelocateWebhookSecretsCli,
  type RelocateWebhookSecretsCliDependencies,
} from './relocate-webhook-secrets';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '99999999-9999-4999-8999-999999999999';
const DATABASE_URL = 'postgresql://postgres@127.0.0.1:54322/postgres';
const LOCAL_ONLY = '--i-understand-local-only';
const DEV = { NODE_ENV: 'development', DATABASE_URL };
const ENCRYPTION_KEY = 'relocate-webhook-secrets-spec-key-32';

interface FakeClientOptions {
  /** The single settings row the tenant transaction sees (absent = already clean). */
  row?: { id: string; value: unknown } | null;
  /** When present the tenant transaction rejects with this value. */
  failure?: unknown;
}

/** Fake Prisma client: one tenant transaction against a fixed settings row. */
function fakeClient(options: FakeClientOptions) {
  const findFirst = jest.fn(async () => options.row ?? null);
  const transaction = jest.fn(
    async (run: (tx: unknown) => Promise<unknown>) => {
      if ('failure' in options) throw options.failure;
      return run({ tenant_admin_settings: { findFirst } });
    },
  );
  return { transaction, findFirst };
}

function harness(
  argv: readonly string[],
  options: FakeClientOptions & {
    environment?: Record<string, string | undefined>;
  } = {},
) {
  const out: string[] = [];
  const err: string[] = [];
  const close = jest.fn(async () => undefined);
  const { transaction, findFirst } = fakeClient(options);
  const createClient = jest.fn((_url: string) => ({
    // The CLI constructs WebhookSecretMigrationService with this fake client.
    client: { $transaction: transaction } as never,
    close,
  }));
  const deps: RelocateWebhookSecretsCliDependencies = {
    createClient,
    out: (line) => out.push(line),
    err: (line) => err.push(line),
    environment: options.environment ?? DEV,
  };
  return {
    run: () => runRelocateWebhookSecretsCli(argv, deps),
    out,
    err,
    close,
    createClient,
    findFirst,
  };
}

describe('relocate-webhook-secrets CLI', () => {
  const savedKey = process.env.ENCRYPTION_KEY;

  beforeAll(() => {
    process.env.ENCRYPTION_KEY = ENCRYPTION_KEY;
  });

  afterAll(() => {
    if (savedKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedKey;
  });

  it('exits 2 with usage and opens no database client when no tenant is named', async () => {
    const missing = harness([]);
    expect(await missing.run()).toBe(2);
    expect(missing.err[0]).toContain(
      'usage: relocate-webhook-secrets --tenant <uuid>',
    );
    expect(missing.err[0]).toContain(LOCAL_ONLY);
    expect(missing.createClient).not.toHaveBeenCalled();

    // A trailing --tenant with no value also names no tenant.
    const dangling = harness(['--tenant']);
    expect(await dangling.run()).toBe(2);
    expect(dangling.createClient).not.toHaveBeenCalled();
  });

  it('refuses a release runtime before any database is named', async () => {
    const refused = harness(['--tenant', TENANT_A, LOCAL_ONLY], {
      environment: { NODE_ENV: 'production', DATABASE_URL },
    });
    expect(await refused.run()).toBe(1);
    expect(refused.err).toEqual([
      'refused: the webhook-secret relocation runs only with NODE_ENV=development or test, never in a release runtime',
    ]);
    expect(refused.out).toEqual([]);
    expect(refused.createClient).not.toHaveBeenCalled();
  });

  it('refuses without the local-only acknowledgement flag', async () => {
    const refused = harness(['--tenant', TENANT_A]);
    expect(await refused.run()).toBe(1);
    expect(refused.err).toEqual([
      `refused: pass ${LOCAL_ONLY} to confirm this targets a local database`,
    ]);
    expect(refused.createClient).not.toHaveBeenCalled();
  });

  it('refuses a database the bootstrap rules do not name and opens no client', async () => {
    const refused = harness(['--tenant', TENANT_A, LOCAL_ONLY], {
      environment: { NODE_ENV: 'development' },
    });
    expect(await refused.run()).toBe(1);
    expect(refused.err[0]).toContain('name the database explicitly');
    expect(refused.err[0]).toContain('no .env file is read');
    expect(refused.createClient).not.toHaveBeenCalled();
  });

  it('prints one report per named tenant, returns 0 and closes the client once', async () => {
    const done = harness([
      '--tenant',
      TENANT_A,
      '--tenant',
      TENANT_B,
      LOCAL_ONLY,
    ]);
    expect(await done.run()).toBe(0);
    expect(done.err).toEqual([]);
    expect(done.out).toHaveLength(2);
    expect(JSON.parse(done.out[0])).toEqual({
      ok: true,
      tenant_id: TENANT_A,
      settings_found: false,
      entries_with_secret: 0,
      keys_created: 0,
      subscriptions_created: 0,
      keys_already_present: 0,
      entries_unresolved: 0,
    });
    expect(JSON.parse(done.out[1])).toMatchObject({
      ok: true,
      tenant_id: TENANT_B,
    });
    expect(done.createClient).toHaveBeenCalledTimes(1);
    expect(done.createClient).toHaveBeenCalledWith(DATABASE_URL);
    expect(done.findFirst).toHaveBeenCalledTimes(2);
    expect(done.close).toHaveBeenCalledTimes(1);
  });

  it('targets the database named by --database-url-env', async () => {
    const named = harness(
      ['--tenant', TENANT_A, LOCAL_ONLY, '--database-url-env', 'RELOCATE_DB'],
      { environment: { NODE_ENV: 'test', RELOCATE_DB: DATABASE_URL } },
    );
    expect(await named.run()).toBe(0);
    expect(named.createClient).toHaveBeenCalledWith(DATABASE_URL);
  });

  it('falls back to the process environment when no environment record is supplied', async () => {
    const savedNodeEnv = process.env.NODE_ENV;
    const savedDatabaseUrl = process.env.DATABASE_URL;
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = DATABASE_URL;
    try {
      const out: string[] = [];
      const err: string[] = [];
      const close = jest.fn(async () => undefined);
      const { transaction } = fakeClient({});
      const deps: RelocateWebhookSecretsCliDependencies = {
        createClient: () => ({
          client: { $transaction: transaction } as never,
          close,
        }),
        out: (line) => out.push(line),
        err: (line) => err.push(line),
      };

      const code = await runRelocateWebhookSecretsCli(
        ['--tenant', TENANT_A, LOCAL_ONLY],
        deps,
      );

      expect(code).toBe(0);
      expect(err).toEqual([]);
      expect(out).toHaveLength(1);
      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      if (savedNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = savedNodeEnv;
      if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = savedDatabaseUrl;
    }
  });

  it('reports a thrown Error as a failed relocation, returns 1 and still closes', async () => {
    const failed = harness(['--tenant', TENANT_A, LOCAL_ONLY], {
      failure: new Error('connection refused'),
    });
    expect(await failed.run()).toBe(1);
    expect(failed.err).toEqual(['relocation failed: connection refused']);
    expect(failed.out).toEqual([]);
    expect(failed.close).toHaveBeenCalledTimes(1);
  });

  it('reports a thrown non-Error value and still closes the client', async () => {
    const failed = harness(['--tenant', TENANT_A, LOCAL_ONLY], {
      failure: 'plain string',
    });
    expect(await failed.run()).toBe(1);
    expect(failed.err).toEqual(['relocation failed: plain string']);
    expect(failed.close).toHaveBeenCalledTimes(1);
  });
});
