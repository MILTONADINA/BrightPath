import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import type { PrismaService } from '../prisma/prisma.service';
import { loadPasskeyCredentialInventory } from './passkey-credential-inventory.helper';

function ownedDatabaseUrl(): string {
  const raw = process.env.R124_PASSKEY_POSTGRES_URL;
  if (!raw) throw new Error('R124_PASSKEY_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r124_passkey_[a-z0-9_]+$/.test(url.pathname.slice(1))
  )
    throw new Error(
      'Passkey inventory proof requires its dedicated local database',
    );
  return raw;
}

if (!process.env.R124_PASSKEY_POSTGRES_URL) {
  describe('passkey PostgreSQL harness admission', () => {
    it('requires an explicitly owned database without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow('R124_PASSKEY_POSTGRES_URL is required');
    });
  });
}
const describePg = process.env.R124_PASSKEY_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

describePg('actual passkey inventory PostgreSQL snapshot and authority', () => {
  let pool: Pool;
  let prisma: PrismaClient;
  const actor = '10000000-0000-4000-8000-000000000001';
  const otherActor = '10000000-0000-4000-8000-000000000002';
  const tenant = '20000000-0000-4000-8000-000000000001';
  const otherTenant = '20000000-0000-4000-8000-000000000002';
  const id = (n: number) =>
    `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  beforeAll(async () => {
    pool = new Pool({ connectionString: ownedDatabaseUrl(), max: 5 });
    prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'public' }),
    });
    // Minimal read-boundary fixture, not a full-schema migration or RLS proof.
    await pool.query(`CREATE TABLE webauthn_credentials (
      id uuid PRIMARY KEY, user_id uuid NOT NULL, tenant_id uuid,
      credential_id text UNIQUE NOT NULL, transports text[] NOT NULL)`);
  });
  beforeEach(async () => {
    await pool.query('TRUNCATE webauthn_credentials');
  });
  afterAll(async () => {
    await pool?.query('DROP TABLE IF EXISTS webauthn_credentials');
    await prisma?.$disconnect();
    await pool?.end();
  });

  async function insert(
    n: number,
    user = actor,
    scope: string | null = tenant,
  ) {
    await pool.query(
      'INSERT INTO webauthn_credentials VALUES ($1,$2,$3,$4,$5)',
      [id(n), user, scope, `credential-${n}`, ['internal']],
    );
  }

  it('keeps a single snapshot when another connection changes credentials between pages', async () => {
    for (let n = 1; n <= 101; n++) await insert(n);
    let pages = 0;
    const observed = {
      $transaction: (
        work: (tx: Prisma.TransactionClient) => Promise<unknown>,
        options: { isolationLevel?: Prisma.TransactionIsolationLevel },
      ) =>
        prisma.$transaction(async (tx) => {
          const reader = {
            webauthn_credentials: {
              findMany: async (
                args: Prisma.webauthn_credentialsFindManyArgs,
              ) => {
                // Execute the real Prisma query, then commit a concurrent change
                // through the pool's other connection before the next page.
                const rows = await tx.webauthn_credentials.findMany(args);
                if (++pages === 1) {
                  await pool.query(
                    'DELETE FROM webauthn_credentials WHERE id=$1',
                    [id(101)],
                  );
                  await insert(102);
                }
                return rows;
              },
            },
          } as unknown as Prisma.TransactionClient;
          return work(reader);
        }, options),
    } as unknown as Pick<PrismaService, '$transaction'>;

    const snapshot = await loadPasskeyCredentialInventory(
      observed,
      actor,
      tenant,
    );
    expect(pages).toBe(2);
    expect(snapshot).toHaveLength(101);
    expect(snapshot.at(-1)?.credential_id).toBe('credential-101');
    const fresh = await loadPasskeyCredentialInventory(
      prisma as unknown as PrismaService,
      actor,
      tenant,
    );
    expect(fresh).toHaveLength(101);
    expect(fresh.at(-1)?.credential_id).toBe('credential-102');
    expect(fresh.some((row) => row.credential_id === 'credential-101')).toBe(
      false,
    );
  });

  it('executes both owner and tenant predicates, including explicit null scope', async () => {
    await insert(1);
    await insert(2);
    await insert(3, otherActor);
    await insert(4, actor, otherTenant);
    await insert(5, actor, null);
    const scoped = await loadPasskeyCredentialInventory(
      prisma as unknown as PrismaService,
      actor,
      tenant,
    );
    expect(scoped.map((row) => row.credential_id)).toEqual([
      'credential-1',
      'credential-2',
    ]);
    const unassigned = await loadPasskeyCredentialInventory(
      prisma as unknown as PrismaService,
      actor,
      null,
    );
    expect(unassigned.map((row) => row.credential_id)).toEqual([
      'credential-5',
    ]);
  });
});
