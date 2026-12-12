import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { revokeIdentityInvitation } from './identity-invitation-revoke.helper';
import type { PrismaService } from '../prisma/prisma.service';

/*
 * PREFLIGHT G4.3 / INV-CONC-008 (BP-INVITATION-REVOKE-001): one revoke intent
 * binds at most one invitation, and PostgreSQL is the arbiter (PGlite in a
 * child process; Jest cannot load PGlite in-process). The table is built from
 * the checked-in DDL only: the identity_invitations CREATE TABLE of
 * 20261110124421_21_identity_relationships_invitations.sql, the column additions
 * from 20261124203000_21_guardian_invitation_purpose.sql, then the whole of
 * 20261128170000_identity_invitations_revoke_intent_unique.sql. The PRODUCTION
 * revoke helper runs on it; the adapter below translates its Prisma calls to
 * the SQL Prisma emits (equality predicates, the compare-and-set UPDATE, the
 * audit INSERT) inside a real BEGIN/COMMIT, rolls back when the callback
 * throws, and surfaces a unique violation as Prisma's P2002.
 *
 * The race case stands for a writer whose spent-intent lookup ran BEFORE
 * another session (one that skipped the advisory lock) committed the same
 * intent on another invitation: its lookup answers "not spent", so only the
 * index can stop the second binding. Removing the helper's P2002 mapping turns
 * that case red; the control case shows the same race spends the intent twice
 * without the migration. This file reads supabase/, so it is a repo-contract
 * test (gate [84]), not a canonical backend spec.
 */

const REPO = resolve(__dirname, '../../..');
const WORKER = join(
  REPO,
  'supabase/migrations/tests/fixtures/pglite-query-worker.mjs',
);
const MIGRATIONS = join(REPO, 'supabase/migrations');
const INDEX = 'identity_invitations_revoke_intent_key';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const ORG = '33333333-3333-4333-8333-333333333333';
const OTHER_ORG = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const INV_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const INV_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const INV_OTHER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const INTENT = '99999999-9999-4999-8999-999999999999';

function invitationsDdl(): string {
  const source = readFileSync(
    join(
      MIGRATIONS,
      '20261110124421_21_identity_relationships_invitations.sql',
    ),
    'utf8',
  );
  const ddl =
    /CREATE TABLE IF NOT EXISTS public\.identity_invitations \([\s\S]*?\n\);/.exec(
      source,
    );
  if (!ddl) throw new Error('identity_invitations DDL not found');
  return ddl[0];
}

/** The shared revoke now selects the existing guardian-purpose columns too. */
function guardianColumnsDdl(): string {
  const source = readFileSync(
    join(MIGRATIONS, '20261124203000_21_guardian_invitation_purpose.sql'),
    'utf8',
  );
  const ddl =
    /ALTER TABLE public\.identity_invitations\s+ADD COLUMN[\s\S]*?;/.exec(
      source,
    );
  if (!ddl) throw new Error('guardian invitation columns DDL not found');
  return ddl[0];
}

const UNIQUE_MIGRATION = readFileSync(
  join(
    MIGRATIONS,
    '20261128170000_identity_invitations_revoke_intent_unique.sql',
  ),
  'utf8',
);

const pending = (id: string, tenant: string, org: string, n: number) =>
  `INSERT INTO public.identity_invitations (id, tenant_id, organization_id, token_hash,
     intended_contact_digest, capability_ceiling_ref, state, expires_at, issued_by,
     issue_intent_id, request_digest, version)
   VALUES ('${id}', '${tenant}', '${org}', '${String(n).repeat(64)}', '${String(n).repeat(64)}',
     'ceiling:teacher', 'pending', '2026-12-31T00:00:00Z', '${ACTOR}', '${id}', '${'e'.repeat(64)}', 3);`;

function schema(withIndex: boolean): string {
  return [
    'DROP TABLE IF EXISTS public.audit_facts, public.audit_logs, public.identity_invitations, public.organizations, public.tenants;',
    'CREATE TABLE public.tenants (id uuid PRIMARY KEY);',
    'CREATE TABLE public.organizations (id uuid PRIMARY KEY);',
    `CREATE TABLE public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
       tenant_id uuid, user_id uuid, action varchar(255) NOT NULL, resource_type text,
       resource_id uuid, school_id uuid, status text, changes jsonb);`,
    `CREATE TABLE public.audit_facts (audit_event_id uuid PRIMARY KEY, tenant_id uuid NOT NULL,
       organization_id uuid, sequence bigint NOT NULL, fact_class text NOT NULL,
       catalogue_operation_id text NOT NULL, intent_id text, outcome_version int NOT NULL,
       principal_type text NOT NULL, principal_id text NOT NULL, decision text NOT NULL,
       reason_category text NOT NULL, purpose text, policy_version text, target_ref text,
       corrects_id uuid, occurred_at timestamptz NOT NULL, prev_hash text NOT NULL,
       hash text NOT NULL, UNIQUE (tenant_id, sequence));`,
    `INSERT INTO public.tenants VALUES ('${TENANT}'), ('${OTHER_TENANT}');`,
    `INSERT INTO public.organizations VALUES ('${ORG}'), ('${OTHER_ORG}');`,
    invitationsDdl(),
    guardianColumnsDdl(),
    withIndex ? UNIQUE_MIGRATION : '',
    pending(INV_A, TENANT, ORG, 1),
    pending(INV_B, TENANT, ORG, 2),
    pending(INV_OTHER, OTHER_TENANT, OTHER_ORG, 3),
  ].join('\n');
}

type Row = Record<string, unknown>;

class PgWorker {
  private readonly child: ChildProcessWithoutNullStreams;
  private next = 0;
  private readonly waiting = new Map<
    number,
    { ok: (r: Row[]) => void; fail: (e: Error) => void }
  >();

  constructor() {
    this.child = spawn(process.execPath, [WORKER], { cwd: REPO });
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      const reply = JSON.parse(line) as {
        id: number;
        rows?: Row[];
        error?: string;
      };
      const waiter = this.waiting.get(reply.id);
      this.waiting.delete(reply.id);
      if (reply.error) waiter?.fail(new Error(reply.error));
      else waiter?.ok(reply.rows ?? []);
    });
  }

  send(
    kind: 'exec' | 'query',
    sql: string,
    params: unknown[] = [],
  ): Promise<Row[]> {
    const id = (this.next += 1);
    return new Promise((ok, fail) => {
      this.waiting.set(id, { ok, fail });
      this.child.stdin.write(`${JSON.stringify({ id, kind, sql, params })}\n`);
    });
  }

  close(): Promise<void> {
    this.child.stdin.end();
    return new Promise((done) => this.child.on('close', () => done()));
  }
}

const IDENTIFIER = /^[a-z_]+$/;
const ident = (name: string) => {
  if (!IDENTIFIER.test(name)) throw new Error(`bad identifier ${name}`);
  return name;
};

/** Equality predicates (and Prisma's `NOT: { id }`) as numbered parameters. */
function predicate(where: Row, params: unknown[]): string {
  const terms: string[] = [];
  for (const [key, value] of Object.entries(where)) {
    if (key === 'NOT') {
      for (const [k, v] of Object.entries(value as Row)) {
        params.push(v);
        terms.push(`${ident(k)} <> $${params.length}`);
      }
    } else {
      params.push(value);
      terms.push(`${ident(key)} = $${params.length}`);
    }
  }
  return terms.join(' AND ');
}

const value = (v: unknown) => (v instanceof Date ? v.toISOString() : v);

function asPrismaError(error: unknown): unknown {
  const message = error instanceof Error ? error.message : String(error);
  if (!/duplicate key value violates unique constraint/.test(message))
    return error;
  return new Prisma.PrismaClientKnownRequestError(message, {
    code: 'P2002',
    clientVersion: Prisma.prismaVersion.client,
    meta: { target: INDEX },
  });
}

/** PrismaService's `$transaction` over the worker; `staleSpentLookup` is the race. */
function pgPrisma(db: PgWorker, faults: { staleSpentLookup?: boolean } = {}) {
  const tx = {
    $executeRaw: async () => 1, // the advisory lock: one connection, nothing to wait on
    identity_invitations: {
      findFirst: async ({
        where,
        select,
      }: {
        where: Row;
        select: Record<string, true>;
      }) => {
        // The lookup ran before the other session committed: it saw nothing.
        if (faults.staleSpentLookup && 'NOT' in where) return null;
        const params: unknown[] = [];
        const cols = Object.keys(select).map(ident).join(', ');
        const rows = await db.send(
          'query',
          `SELECT ${cols} FROM public.identity_invitations WHERE ${predicate(where, params)} LIMIT 1`,
          params,
        );
        const row = rows[0];
        if (row && typeof row.expires_at === 'string')
          row.expires_at = new Date(row.expires_at);
        return row ?? null;
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const params = Object.values(data).map(value);
        const set = Object.keys(data)
          .map((key, i) => `${ident(key)} = $${i + 1}`)
          .join(', ');
        const rows = await db
          .send(
            'query',
            `UPDATE public.identity_invitations SET ${set} WHERE ${predicate(where, params)} RETURNING id`,
            params,
          )
          .catch((error: unknown) => {
            throw asPrismaError(error);
          });
        return { count: rows.length };
      },
    },
    // The revoke path appends a hash-chained audit fact in the same transaction
    // (audit-fact-writer.helper.ts); real SQL stores it, so ROLLBACK drops it too.
    audit_facts: {
      findFirst: async ({ where }: { where: Row }) => {
        if (Object.keys(where).join() !== 'tenant_id') {
          throw new Error(
            `unsupported audit_facts filter ${Object.keys(where).join()}`,
          );
        }
        const rows = await db.send(
          'query',
          'SELECT sequence::text AS sequence, hash FROM public.audit_facts WHERE tenant_id = $1 ORDER BY sequence DESC LIMIT 1',
          [where.tenant_id],
        );
        return rows[0]
          ? { sequence: BigInt(String(rows[0].sequence)), hash: rows[0].hash }
          : null;
      },
      create: async ({ data }: { data: Row }) => {
        const keys = Object.keys(data).map(ident);
        await db.send(
          'query',
          `INSERT INTO public.audit_facts (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
          Object.values(data).map((v) =>
            typeof v === 'bigint'
              ? v.toString()
              : v instanceof Date
                ? v.toISOString()
                : v,
          ),
        );
        return data;
      },
    },
    audit_logs: {
      create: async ({ data }: { data: Row }) => {
        const keys = Object.keys(data).map(ident);
        await db.send(
          'query',
          `INSERT INTO public.audit_logs (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
          Object.values(data).map((v) =>
            typeof v === 'object' && v !== null ? JSON.stringify(v) : v,
          ),
        );
        return {};
      },
    },
  };
  return {
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
      await db.send('exec', 'BEGIN');
      try {
        const result = await fn(tx);
        await db.send('exec', 'COMMIT');
        return result;
      } catch (error) {
        await db.send('exec', 'ROLLBACK');
        throw error;
      }
    },
  };
}

const ctx = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: true, organizationIds: [] },
  now: new Date('2026-11-27T09:00:00.000Z'),
};
const bindElsewhere = (id: string) =>
  `UPDATE public.identity_invitations SET state = 'revoked', revoked_at = now(),
     revoked_by = '${ACTOR}', revoke_intent_id = '${INTENT}', version = 4
   WHERE id = '${id}'`;

describe('G4.3 BP-INVITATION-REVOKE-001 revoke intent is unique at the database', () => {
  jest.setTimeout(600_000);
  let db: PgWorker;

  beforeAll(() => {
    db = new PgWorker();
  });
  afterAll(() => db.close());

  const revoke = (id: string, faults: { staleSpentLookup?: boolean } = {}) =>
    revokeIdentityInvitation(
      pgPrisma(db, faults) as PrismaService,
      ctx,
      id,
      { intent_id: INTENT, expected_version: 3 },
      {
        withinInviterCeiling: ({ capabilityCeilingRef }) =>
          Promise.resolve(capabilityCeilingRef === 'ceiling:teacher'),
      },
    );
  const holders = () =>
    db.send(
      'query',
      `SELECT id, state, version FROM public.identity_invitations
        WHERE revoke_intent_id = $1 ORDER BY tenant_id, id`,
      [INTENT],
    );
  const audits = async () => {
    const [logs] = await db.send(
      'query',
      'SELECT count(*)::int AS n FROM public.audit_logs',
    );
    const [facts] = await db.send(
      'query',
      'SELECT count(*)::int AS n FROM public.audit_facts',
    );
    // Each revoke writes the legacy row and its hash-chained fact together, or neither.
    expect(facts.n).toBe(logs.n);
    return logs.n;
  };

  it('the database refuses a second invitation bound to the same tenant revoke intent', async () => {
    await db.send('exec', schema(true));
    await db.send('exec', bindElsewhere(INV_A));
    await expect(db.send('exec', bindElsewhere(INV_B))).rejects.toThrow(
      `duplicate key value violates unique constraint "${INDEX}"`,
    );
    // Per tenant: the same intent value in another tenant is not a reuse.
    await expect(db.send('exec', bindElsewhere(INV_OTHER))).resolves.toEqual(
      [],
    );
    await expect(holders()).resolves.toEqual([
      { id: INV_A, state: 'revoked', version: 4 },
      { id: INV_OTHER, state: 'revoked', version: 4 },
    ]);
  });

  it('the same intent on the same invitation replays the first outcome, audited once', async () => {
    await db.send('exec', schema(true));
    const first = await revoke(INV_A);
    expect(first).toEqual({
      id: INV_A,
      state: 'revoked',
      expires_at: '2026-12-31T00:00:00.000Z',
      version: 4,
    });
    await expect(revoke(INV_A)).resolves.toEqual(first);
    await expect(holders()).resolves.toEqual([
      { id: INV_A, state: 'revoked', version: 4 },
    ]);
    await expect(audits()).resolves.toBe(1);
  });

  it('a spent intent sent for another invitation is refused as a reused key', async () => {
    await db.send('exec', schema(true));
    await revoke(INV_A);
    await expect(revoke(INV_B)).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    await expect(holders()).resolves.toEqual([
      { id: INV_A, state: 'revoked', version: 4 },
    ]);
    await expect(audits()).resolves.toBe(1);
  });

  it('a lookup that missed a concurrent binding is stopped by the index, answered as a reused key, and writes nothing', async () => {
    await db.send('exec', schema(true));
    await db.send('exec', bindElsewhere(INV_A)); // the lock-skipping session commits
    await expect(
      revoke(INV_B, { staleSpentLookup: true }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    await expect(holders()).resolves.toEqual([
      { id: INV_A, state: 'revoked', version: 4 },
    ]);
    await expect(
      db.send(
        'query',
        'SELECT state, version FROM public.identity_invitations WHERE id = $1',
        [INV_B],
      ),
    ).resolves.toEqual([{ state: 'pending', version: 3 }]);
    await expect(audits()).resolves.toBe(0);
  });

  // Verifier additions (2026-11-28): partiality, a duplicate INSERT, and the
  // migration's behaviour on pre-existing duplicates (fail loudly, delete nothing).
  it('the index is partial: any number of rows with no revoke intent coexist', async () => {
    await db.send('exec', schema(true));
    await expect(
      db.send(
        'query',
        `SELECT count(*)::int AS n FROM public.identity_invitations
          WHERE tenant_id = $1 AND revoke_intent_id IS NULL`,
        [TENANT],
      ),
    ).resolves.toEqual([{ n: 2 }]);
    await expect(
      db.send(
        'query',
        `SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname = $1`,
        [INDEX],
      ),
    ).resolves.toEqual([
      {
        indexdef: `CREATE UNIQUE INDEX ${INDEX} ON public.identity_invitations USING btree (tenant_id, revoke_intent_id) WHERE (revoke_intent_id IS NOT NULL)`,
      },
    ]);
  });

  it('a duplicate INSERT carrying a spent (tenant, revoke intent) is refused', async () => {
    await db.send('exec', schema(true));
    await db.send('exec', bindElsewhere(INV_A));
    const dupe = pending('dddddddd-dddd-4ddd-8ddd-dddddddddddd', TENANT, ORG, 4)
      .replace(
        'issue_intent_id, request_digest, version)',
        'issue_intent_id, request_digest, version, revoke_intent_id)',
      )
      .replace(
        `'${'e'.repeat(64)}', 3);`,
        `'${'e'.repeat(64)}', 3, '${INTENT}');`,
      );
    expect(dupe).toContain(INTENT);
    await expect(db.send('exec', dupe)).rejects.toThrow(
      `duplicate key value violates unique constraint "${INDEX}"`,
    );
    await expect(holders()).resolves.toEqual([
      { id: INV_A, state: 'revoked', version: 4 },
    ]);
  });

  it('on pre-existing duplicates the migration fails loudly and deletes nothing', async () => {
    await db.send('exec', schema(false));
    await db.send('exec', bindElsewhere(INV_A));
    await db.send('exec', bindElsewhere(INV_B));
    await expect(db.send('exec', UNIQUE_MIGRATION)).rejects.toThrow(
      /could not create unique index/,
    );
    expect((await holders()).map((row) => row.id)).toEqual([INV_A, INV_B]);
    await expect(
      db.send(
        'query',
        `SELECT count(*)::int AS n FROM pg_indexes WHERE indexname = $1`,
        [INDEX],
      ),
    ).resolves.toEqual([{ n: 0 }]);
  });

  it('control: without the migration the same race spends one intent on two invitations', async () => {
    await db.send('exec', schema(false));
    await db.send('exec', bindElsewhere(INV_A));
    await expect(
      revoke(INV_B, { staleSpentLookup: true }),
    ).resolves.toMatchObject({
      id: INV_B,
      state: 'revoked',
    });
    expect((await holders()).map((row) => row.id)).toEqual([INV_A, INV_B]);
  });
});
