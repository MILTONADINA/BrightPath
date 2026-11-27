import { runBootstrapCli } from './bootstrap-platform-operator';
import { BOOTSTRAP_GRANTOR } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import {
  ADMIN_2,
  grantStoreFake,
  OPERATOR,
  seedOperator,
} from '../auth/role-grants/role-grants.spec-helper';

const LOCAL_DB = 'postgresql://postgres@127.0.0.1:54322/postgres';
const DEV = { NODE_ENV: 'development', DATABASE_URL: LOCAL_DB };

function harness(env: Record<string, string | undefined> = DEV) {
  const db = grantStoreFake();
  db.profiles.rows.push({ id: OPERATOR, tenant_id: null });
  const out: string[] = [];
  const err: string[] = [];
  const createClient = jest.fn(() => ({
    client: db as never,
    close: jest.fn(async () => undefined),
  }));
  const run = (argv: string[]) =>
    runBootstrapCli(argv, {
      createClient,
      out: (l) => out.push(l),
      err: (l) => err.push(l),
      environment: env,
    });
  return { db, out, err, createClient, run };
}

const ARGS = [
  '--principal',
  OPERATOR,
  '--reason',
  'first BrightPath operator',
  '--i-understand-local-only',
];

describe('BP-GRANT-BOOTSTRAP-001 first platform operator (local CLI only)', () => {
  it('writes exactly one PLATFORM operator grant and its control-plane audit fact', async () => {
    const h = harness();
    expect(await h.run(ARGS)).toBe(0);
    expect(h.db.access_grants.rows).toHaveLength(1);
    expect(h.db.access_grants.rows[0]).toMatchObject({
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      principal_id: OPERATOR,
      granted_by: BOOTSTRAP_GRANTOR,
      status: 'ACTIVE',
    });
    expect(h.db.control_plane_audit_facts.rows).toHaveLength(1);
    expect(h.db.control_plane_audit_facts.rows[0]).toMatchObject({
      action: 'access.platform_grant.bootstrapped',
      resource_id: h.db.access_grants.rows[0].id,
      outcome_code: 'BOOTSTRAPPED',
    });
    expect(
      await new RoleGrantResolver(h.db as never).holdsOnPlatform(
        OPERATOR,
        'BP-GRANT-ISSUE-001',
      ),
    ).toBe(true);
  });

  it('BP-GRANT-BOOTSTRAP-002: refuses once any live platform operator exists; nothing is written', async () => {
    const h = harness();
    seedOperator(h.db, { principal_id: ADMIN_2, granted_by: OPERATOR });
    expect(await h.run(ARGS)).toBe(1);
    expect(h.err.join('\n')).toMatch(/live platform operator already exists/);
    expect(h.db.access_grants.rows).toHaveLength(1);
    expect(h.db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('BP-GRANT-BOOTSTRAP-002: a second run after a successful bootstrap is refused', async () => {
    const h = harness();
    expect(await h.run(ARGS)).toBe(0);
    expect(await h.run(ARGS)).toBe(1);
    expect(h.db.access_grants.rows).toHaveLength(1);
  });

  it.each([
    ['production', { NODE_ENV: 'production' }],
    ['absent NODE_ENV', {}],
    ['Vercel', { NODE_ENV: 'development', VERCEL: '1' }],
  ])(
    'BP-GRANT-BOOTSTRAP-003: refuses in a %s runtime before any database client exists',
    async (_l, env) => {
      const h = harness(env);
      expect(await h.run(ARGS)).toBe(1);
      expect(h.createClient).not.toHaveBeenCalled();
      expect(h.db.access_grants.rows).toHaveLength(0);
    },
  );

  it('BP-GRANT-BOOTSTRAP-004: an unknown or nil principal is refused; usage errors exit 2', async () => {
    const h = harness();
    const local = '--i-understand-local-only';
    expect(
      await h.run([
        '--principal',
        '4a000000-0000-4000-8000-00000000004a',
        '--reason',
        'x',
        local,
      ]),
    ).toBe(1);
    expect(
      await h.run(['--principal', BOOTSTRAP_GRANTOR, '--reason', 'x', local]),
    ).toBe(1);
    expect(await h.run(['--principal', OPERATOR])).toBe(2);
    expect(h.db.access_grants.rows).toHaveLength(0);
  });

  it('BP-GRANT-BOOTSTRAP-005: no HTTP route issues a platform operator grant', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { readFileSync, readdirSync } =
      require('node:fs') as typeof import('node:fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { join } = require('node:path') as typeof import('node:path');
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? walk(join(dir, e.name))
          : e.name.endsWith('.controller.ts')
            ? [join(dir, e.name)]
            : [],
      );
    const callers = walk(join(__dirname, '..')).filter((f) =>
      /bootstrapFirstPlatformOperator|platform-operator-bootstrap/.test(
        readFileSync(f, 'utf8'),
      ),
    );
    expect(callers).toEqual([]);
  });
});
