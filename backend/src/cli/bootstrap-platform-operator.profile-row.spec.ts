/**
 * features/feature-21, "Own profile read (effect-free)", OP-3: the profile read
 * no longer creates a row, so the local first-operator ceremony writes the row
 * of an operator made by hand at the provider.
 */
import { runBootstrapCli } from './bootstrap-platform-operator';
import {
  LocalOperatorProfileRefused,
  writeLocalOperatorProfile,
} from '../auth/role-grants/local-operator-profile.helper';
import {
  ADMIN_2,
  grantStoreFake,
  OPERATOR,
  seedOperator,
} from '../auth/role-grants/role-grants.spec-helper';

const ARGS = [
  '--principal',
  OPERATOR,
  '--reason',
  'first BrightPath operator',
  '--i-understand-local-only',
];

/** A provider subject, and no profile row yet. */
function harness(subject: Record<string, unknown> | null) {
  const db = grantStoreFake();
  if (subject) db.auth_users.rows.push({ id: OPERATOR, ...subject });
  const err: string[] = [];
  const run = () =>
    runBootstrapCli(ARGS, {
      createClient: () => ({
        client: db as never,
        close: jest.fn(async () => undefined),
      }),
      out: () => undefined,
      err: (line) => err.push(line),
      environment: {
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://postgres@127.0.0.1:54322/postgres',
      },
    });
  const own = () => db.profiles.rows.filter((row) => row.id === OPERATOR);
  return { db, err, run, own };
}

const LIVE = { email: 'operator@example.test', deleted_at: null };

describe('OP-3: the local first-operator ceremony writes the missing row', () => {
  it('writes a tenant-less active row for a provider subject, then grants', async () => {
    const h = harness(LIVE);
    expect(await h.run()).toBe(0);
    expect(h.own()).toEqual([
      expect.objectContaining({
        email: 'operator@example.test',
        status: 'active',
        onboarding_complete: false,
      }),
    ]);
    expect(h.own()[0].tenant_id ?? null).toBeNull();
    expect(h.db.access_grants.rows).toHaveLength(2);
  });

  it.each([
    ['no provider subject', null],
    ['a deleted provider subject', { ...LIVE, deleted_at: new Date() }],
  ])('writes nothing for %s', async (_name, subject) => {
    const h = harness(subject);
    expect(await h.run()).toBe(1);
    expect(h.err.join('\n')).toMatch(/no profile exists/);
    expect(h.own()).toEqual([]);
    expect(h.db.access_grants.rows).toHaveLength(0);
  });

  it('refuses the ceremony for an account that arrives with a grant and no row', async () => {
    const h = harness(LIVE);
    seedOperator(h.db, { granted_by: ADMIN_2 });
    h.db.profiles.rows.splice(0);
    expect(await h.run()).toBe(1);
    expect(h.err.join('\n')).toMatch(/bootstrap is one-time/);
    expect(h.own()).toEqual([]);
    expect(h.db.access_grants.rows).toHaveLength(1);
  });

  it('writes no row when the ceremony is refused for another reason', async () => {
    const h = harness(LIVE);
    seedOperator(h.db, { principal_id: ADMIN_2, granted_by: OPERATOR });
    expect(await h.run()).toBe(1);
    expect(h.err.join('\n')).toMatch(/live platform operator already exists/);
    expect(h.own()).toEqual([]);
  });
});

/** INV-AUTHZ-355: the writer holds the rule itself, whatever its caller checked. */
describe('INV-AUTHZ-355: the local operator profile writer', () => {
  it('writes the row for a live subject that no operator grant names', async () => {
    const h = harness(LIVE);
    expect(await writeLocalOperatorProfile(h.db as never, OPERATOR)).toBe(true);
    expect(h.own()).toHaveLength(1);
  });

  it.each([
    ['a live', {}],
    ['an ended', { status: 'REVOKED' }],
  ])(
    'refuses an account that arrives holding %s operator grant',
    async (_name, over) => {
      const h = harness(LIVE);
      seedOperator(h.db, { granted_by: ADMIN_2, ...over });
      h.db.profiles.rows.splice(0);
      await expect(
        writeLocalOperatorProfile(h.db as never, OPERATOR),
      ).rejects.toThrow(LocalOperatorProfileRefused);
      expect(h.own()).toEqual([]);
      expect(h.db.access_grants.rows).toHaveLength(1);
    },
  );
});
