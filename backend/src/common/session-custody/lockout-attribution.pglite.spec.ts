import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { asPrisma } from '../testing/in-memory-where';
import { MemoryThrottlerStorage } from './login-chain.spec-helper';
import { recordLockoutEvent } from './budget-lockout-event.helper';

type Profile = { email: string; tenant_id: string | null };
type Query = { text: string; values: unknown[] };
type EngineResult = {
  rows: Record<string, unknown>[];
  error?: string;
};

async function attribute(identifier: string, profiles: Profile[]) {
  const emitted: { text: string; rowCount: number }[] = [];
  const pool = new Pool();
  // Keep Prisma's real compiler and adapter. Only the wire transport changes:
  // every emitted statement is executed by the existing PGlite engine harness.
  Object.defineProperty(pool, 'query', {
    value: async ({ text, values }: Query) => {
      const results: EngineResult[] = JSON.parse(
        execFileSync(
          process.execPath,
          [join(__dirname, '../../queues/scale-pglite-runner.mjs')],
          {
            input: JSON.stringify([
              {
                sql: 'CREATE TABLE public.profiles (id uuid PRIMARY KEY, email text, tenant_id text)',
              },
              ...profiles.map((profile, index) => ({
                sql: 'INSERT INTO public.profiles (id, email, tenant_id) VALUES ($1, $2, $3)',
                values: [
                  `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
                  profile.email,
                  profile.tenant_id,
                ],
              })),
              { sql: text, values },
            ]),
            encoding: 'utf8',
          },
        ),
      );
      for (const step of results) {
        if (step.error) throw new Error(step.error);
      }
      const result = results.at(-1);
      if (!result) throw new Error('missing PostgreSQL result');
      const fields = Object.keys(result.rows[0] ?? { tenant_id: null }).map(
        (name) => ({ name, dataTypeID: name === 'id' ? 2950 : 25 }),
      );
      emitted.push({ text, rowCount: result.rows.length });
      return {
        fields,
        rows: result.rows.map((row) => fields.map((f) => row[f.name])),
        rowCount: result.rows.length,
      };
    },
  });
  const client = new PrismaClient({ adapter: new PrismaPg(pool) });
  const create = jest.fn().mockResolvedValue({ id: 'fact-1' });
  try {
    await recordLockoutEvent(
      {
        storage: new MemoryThrottlerStorage(),
        prisma: asPrisma({
          profiles: client.profiles,
          $queryRaw: client.$queryRaw.bind(client),
          control_plane_audit_facts: { create },
        }),
      },
      {
        routeClass: 'login',
        ceiling: 'pair',
        identifier,
        address: '203.0.113.7',
        windowSeconds: 900,
      },
      {},
    );
    expect(create).toHaveBeenCalledTimes(1);
    expect(emitted).toHaveLength(1);
    return { tenant: create.mock.calls[0][0].data.details.tenant_id, emitted };
  } finally {
    await client.$disconnect();
    await pool.end();
  }
}

describe('LOCKOUT-ATTRIBUTION-LITERAL: real Prisma SQL on PostgreSQL', () => {
  const alice = [{ email: 'alice@school.test', tenant_id: 'tenant-a' }];

  it.each([
    'al_ce@school.test',
    'a%ce@school.test',
    'ALICE+different@school.test',
  ])('unknown literal mailbox %s stays platform-only', async (identifier) => {
    expect((await attribute(identifier, alice)).tenant).toBeNull();
  });

  it('matches the exact mailbox case-insensitively and preserves tags', async () => {
    expect((await attribute(' ALICE@school.test ', alice)).tenant).toBe(
      'tenant-a',
    );
    expect(
      (
        await attribute(' ALICE+TAG@school.test ', [
          ...alice,
          { email: 'alice+tag@school.test', tenant_id: 'tenant-b' },
          { email: 'alice+tag@school.test', tenant_id: null },
        ])
      ).tenant,
    ).toBe('tenant-b');
  });

  it('multiple profiles in one tenant still attribute that tenant', async () => {
    expect(
      (
        await attribute('ALICE@school.test', [
          ...alice,
          ...alice,
          { email: 'ALICE@school.test', tenant_id: 'tenant-a' },
        ])
      ).tenant,
    ).toBe('tenant-a');
  });

  it.each(['a_b@school.test', 'a%b@school.test', 'a\\b@school.test'])(
    'a stored literal metacharacter mailbox %s matches only itself',
    async (identifier) => {
      expect(
        (
          await attribute(identifier.toUpperCase(), [
            ...alice,
            { email: identifier, tenant_id: 'tenant-b' },
          ])
        ).tenant,
      ).toBe('tenant-b');
    },
  );

  it('three distinct tenants stay platform-only and the database returns at most two rows', async () => {
    const result = await attribute('alice@school.test', [
      ...alice,
      ...alice,
      { email: 'ALICE@school.test', tenant_id: 'tenant-b' },
      { email: 'alice@school.test', tenant_id: 'tenant-c' },
      { email: 'alice@school.test', tenant_id: null },
    ]);
    expect(result.tenant).toBeNull();
    expect(result.emitted[0].text).toMatch(/\bLIMIT\s+2\b/i);
    expect(result.emitted[0].rowCount).toBe(2);
  });
});
