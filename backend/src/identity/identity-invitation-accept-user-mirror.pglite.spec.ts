import { execFileSync } from 'child_process';
import { join } from 'path';
import { ensureAcceptedInviteeMirror } from './identity-invitation-accept-user-mirror.helper';

// BP-INVITATION-ACCEPT-001 US-21.3 on a real PostgreSQL engine (PGlite in a
// child process; jest cannot load it, see scale-pglite-runner.mjs).
//
// The unit double asserts the primary-key no-op; this spec proves it. The
// shipped helper runs against public.users / public.profiles with the
// constraints the mirror relies on (id PRIMARY KEY, email UNIQUE). Each Prisma
// call is translated to the SQL Prisma emits for it on PostgreSQL: equality
// predicates for `where`, and `INSERT ... ON CONFLICT DO NOTHING` for
// `createMany({ skipDuplicates: true })`.
//
// Removing the tenant predicate from the mirror read, or returning the subject
// id when the insert writes zero rows, fails this spec.

const BACKEND = join(__dirname, '../..');
const RUNNER = join(__dirname, '../queues/scale-pglite-runner.mjs');

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const ELSEWHERE = '44444444-4444-4444-8444-444444444444';

const SCHEMA = `
  CREATE TABLE public.users (
    id uuid PRIMARY KEY, tenant_id uuid, email varchar(255) NOT NULL UNIQUE,
    phone varchar(20), first_name varchar(100) NOT NULL, last_name varchar(100) NOT NULL);
  CREATE TABLE public.profiles (
    id uuid PRIMARY KEY, tenant_id uuid, email varchar(255), full_name varchar(255),
    phone varchar(20));
  INSERT INTO public.profiles (id, tenant_id, email, full_name, phone)
    VALUES ('${SUBJECT}', '${TENANT}', 'Invitee@Example.test', 'Ada Lovelace', NULL);`;

type Step = { sql: string; values?: unknown[] };
type Result = { rows?: Array<Record<string, unknown>>; error?: string };
type Where = Record<string, string>;

const IDENTIFIER = /^[a-z_]+$/;

function run(seed: string, statement?: Step): Array<Record<string, unknown>> {
  const steps: Step[] = [{ sql: `${SCHEMA}\n${seed}` }];
  if (statement) steps.push(statement);
  const out = JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify(steps),
      cwd: BACKEND,
    }).toString(),
  ) as Result[];
  const errors = out.map((r) => r.error).filter(Boolean);
  if (errors.length) throw new Error(errors.join('; '));
  return out[out.length - 1].rows ?? [];
}

function columns(names: string[]): string {
  for (const name of names) if (!IDENTIFIER.test(name)) throw new Error(name);
  return names.join(', ');
}

/** A transaction over one database state: the seed plus the statements run so far. */
function database(seed: string) {
  let state = seed;
  const select =
    (table: string) =>
    async (args: { where: Where; select: Record<string, true> }) => {
      const keys = Object.keys(args.where);
      columns(keys);
      const predicate = keys
        .map((key, i) => `${key} = $${i + 1}`)
        .join(' AND ');
      const rows = run(state, {
        sql: `SELECT ${columns(Object.keys(args.select))} FROM public.${table} WHERE ${predicate} LIMIT 1`,
        values: keys.map((key) => args.where[key]),
      });
      return rows[0] ?? null;
    };
  const read = select('users');
  const tx = {
    public_users: {
      findFirst: read,
      findUnique: read,
      createMany: async (args: {
        skipDuplicates: boolean;
        data: Record<string, unknown>;
      }) => {
        const keys = Object.keys(args.data);
        const insert = `INSERT INTO public.users (${columns(keys)}) VALUES (${keys
          .map((key) => {
            const value = args.data[key];
            return value === null
              ? 'NULL'
              : `'${String(value).replace(/'/g, "''")}'`;
          })
          .join(', ')})${args.skipDuplicates ? ' ON CONFLICT DO NOTHING' : ''}`;
        const rows = run(state, { sql: `${insert} RETURNING id`, values: [] });
        state = `${state}\n${insert};`;
        return { count: rows.length };
      },
    },
    profiles: { findFirst: select('profiles') },
  };
  const users = () =>
    run(state, {
      sql: 'SELECT id, tenant_id, email FROM public.users ORDER BY email',
      values: [],
    });
  return { tx, users };
}

const mirror = (tenant: string | null, email = 'held@example.test') =>
  `INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
     VALUES ('${SUBJECT}', ${tenant ? `'${tenant}'` : 'NULL'}, '${email}', 'Held', 'Row');`;

describe('BP-INVITATION-ACCEPT-001 US-21.3 invitee mirror on PostgreSQL', () => {
  jest.setTimeout(120_000);

  it('a mirror held by another tenant yields a null actor and is never rehomed', async () => {
    const db = database(mirror(OTHER));
    await expect(
      ensureAcceptedInviteeMirror(db.tx as never, SUBJECT, TENANT),
    ).resolves.toBeNull();
    expect(db.users()).toEqual([
      { id: SUBJECT, tenant_id: OTHER, email: 'held@example.test' },
    ]);
  });

  it('a mirror with no tenant yields a null actor and keeps no tenant', async () => {
    const db = database(mirror(null));
    await expect(
      ensureAcceptedInviteeMirror(db.tx as never, SUBJECT, TENANT),
    ).resolves.toBeNull();
    expect(db.users()).toEqual([
      { id: SUBJECT, tenant_id: null, email: 'held@example.test' },
    ]);
  });

  it('a mirror in the invitation tenant is reused untouched', async () => {
    const db = database(mirror(TENANT));
    await expect(
      ensureAcceptedInviteeMirror(db.tx as never, SUBJECT, TENANT),
    ).resolves.toBe(SUBJECT);
    expect(db.users()).toEqual([
      { id: SUBJECT, tenant_id: TENANT, email: 'held@example.test' },
    ]);
  });

  it('a missing mirror is created in the invitation tenant from the profile', async () => {
    const db = database('');
    await expect(
      ensureAcceptedInviteeMirror(db.tx as never, SUBJECT, TENANT),
    ).resolves.toBe(SUBJECT);
    expect(db.users()).toEqual([
      { id: SUBJECT, tenant_id: TENANT, email: 'invitee@example.test' },
    ]);
  });

  it('an e-mail held by another identity is never merged (null actor)', async () => {
    const db = database(
      `INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
         VALUES ('${ELSEWHERE}', '${OTHER}', 'invitee@example.test', 'Other', 'Person');`,
    );
    await expect(
      ensureAcceptedInviteeMirror(db.tx as never, SUBJECT, TENANT),
    ).resolves.toBeNull();
    expect(db.users()).toEqual([
      { id: ELSEWHERE, tenant_id: OTHER, email: 'invitee@example.test' },
    ]);
  });
});
