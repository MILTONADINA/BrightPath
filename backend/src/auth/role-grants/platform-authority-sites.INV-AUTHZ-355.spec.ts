// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts none outside the closed site list reads a platform operator grant.
// Reason: the spec enumerates every backend source against the closed list of
// platform authority sites, and that no unlisted file reads a platform grant is
// a fact about the source that no behavioural case alone can prove.
// Ledger BM-245; review file
// merge-receipts/verifier-platform-operator-gate44-6f8d074686.json;
// supervisor ruling 2026-12-23, owner confirms before main
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditSearchAuthorityGuard } from '../../audit/audit-search-authority.guard';
import { AuditSearchSnapshotController } from '../../audit/audit-search-snapshot.controller';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { assertProvisioningOperator } from '../../domain-persistence/tenant-provisioning-operator.helper';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { platformOperatorOperations } from '../../ux-journeys/platform-operator-operations.helper';
import { withoutUnprovenPlatformLabels } from '../platform-operator-authority.helper';
import {
  assertAdministratorRemovable,
  assertMayEndAdministrator,
} from '../principal-exit-role-grants.helper';
import { ROLE_CAPABILITIES } from './first-school-role.catalogue';
import { AuthoritySourceResolver } from './authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from './authority-source.spec-helper';
import { RoleGrantTenancyLifecycleGrants } from './role-grant-module-adapters';
import { roleGrantInvitationPorts } from './role-grant-invitation.ports';
import { grantorAuthorized } from './role-grant-rules.helper';
import { GrantListPostgresFixture } from './role-grants-list.spec-helper';
import {
  liveOperatorGrants,
  liveReleaseOwnerGrantRead,
  platformOperatorAuthorityRead,
  principalHoldsMfaRequiredRole,
  RoleGrantResolver,
} from './role-grant.resolver';
import {
  asRoot,
  grantStoreFake,
  NOW,
  OPERATOR,
  SCHOOL_A,
  seedGrant,
  seedOperator,
  TENANT_A,
} from './role-grants.spec-helper';

/**
 * INV-AUTHZ-355, site by site. Every source file that decides on platform
 * authority has one row here: it asks the one function (or something that
 * does) the stated number of times and reads no platform grant of its own. A
 * site that starts deciding for itself turns its row red. Sites that can be
 * called directly are also called, with a tenant-less holder as the control.
 */

/** A school account holding the same live PLATFORM grant as the operator. */
const BOUND = '3b000000-0000-4000-8000-00000000003b';
/** An account with the same grants and no profile row at all. */
const ROWLESS = '3d000000-0000-4000-8000-00000000003d';

function world() {
  const store = grantStoreFake();
  const since = { effective_from: new Date('2020-01-01T00:00:00.000Z') };
  seedOperator(store, { ...since, operations: ['saas.catalog.manage'] });
  store.profiles.rows.push({
    id: BOUND,
    tenant_id: TENANT_A,
    status: 'active',
    archived_at: null,
  });
  const platform = (principal_id: string, role: string) =>
    seedGrant(store, {
      ...since,
      principal_id,
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role,
      operations: ['saas.catalog.manage'],
    });
  platform(BOUND, 'platform_operator');
  platform(OPERATOR, 'platform_release_owner');
  platform(BOUND, 'platform_release_owner');
  platform(ROWLESS, 'platform_operator');
  platform(ROWLESS, 'platform_release_owner');
  return store;
}

/** The ledger's read-only count, as INV-AUTHZ-355 prints it. */
const INERT_ROWS = `SELECT count(*) AS inert_grants, count(DISTINCT g.principal_id) AS accounts
  FROM public.access_grants g
  LEFT JOIN public.profiles p ON p.id = g.principal_id
 WHERE g.scope_kind = 'PLATFORM'
   AND g.role IN ('platform_operator', 'platform_release_owner')
   AND g.status = 'ACTIVE'
   AND (g.effective_to IS NULL OR g.effective_to > now())
   AND (p.id IS NULL OR p.tenant_id IS NOT NULL)
   AND NOT EXISTS (SELECT 1 FROM public.platform_grant_revocations r
                    WHERE r.grant_id = g.id)`;

/**
 * FR-032: the lifecycle authority the price list binds. The signed roster names
 * the asked person, so only the grant and the tenant-less profile decide.
 */
function priceListAuthority(id: string, db: ReturnType<typeof world>) {
  // The authority reads the real clock, so the roster is dated by it.
  const from = new Date(Date.now() - 60_000);
  const to = new Date(Date.now() + 3_600_000);
  const roster = rosterFixture({
    issuedAt: from,
    expiresAt: to,
    rawEntries: [
      {
        person_id: id,
        capabilities: ['saas.catalog.manage'],
        effective_from: from.toISOString(),
        expires_at: to.toISOString(),
        revoked: false,
      },
    ],
  }).current();
  return new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants(
      new RoleGrantResolver(asPrisma(db)),
      new AuthoritySourceResolver(
        asPrisma(db),
        undefined,
        undefined,
        undefined,
        { current: () => Promise.resolve(roster) },
        memoryRosterMark(),
      ),
    ),
    { hasFreshElevation: () => Promise.resolve(true) },
  );
}

const passes = (decision: Promise<unknown>) =>
  decision.then(
    () => true,
    () => false,
  );

const exit = (principalId: string) => ({
  tenantId: TENANT_A,
  organizationId: SCHOOL_A,
  actorId: principalId,
  now: NOW,
});

/** Each answers: does this principal get platform authority at this site? */
const DECISIONS: Array<
  [string, (id: string, db: ReturnType<typeof world>) => Promise<boolean>]
> = [
  [
    'the platform operator route guard',
    (id, db) =>
      passes(
        new PlatformOperatorGrantGuard(asPrisma(db)).canActivate({
          switchToHttp: () => ({ getRequest: () => ({ user: { sub: id } }) }),
        } as unknown as ExecutionContext),
      ),
  ],
  [
    'the price list authority',
    (id, db) =>
      passes(priceListAuthority(id, db).assert(id, 'saas.catalog.manage')),
  ],
  [
    'holdsOnPlatform',
    (id, db) =>
      new RoleGrantResolver(asPrisma(db)).holdsOnPlatform(
        id,
        ROLE_CAPABILITIES.platform_operator[0],
        NOW,
      ),
  ],
  [
    'a platform role label',
    async (id, db) =>
      (
        await withoutUnprovenPlatformLabels(asRoot(db), id, [
          { role: 'platform_admin', tenant_id: null, organization_id: null },
        ])
      ).length > 0,
  ],
  [
    'the school_administrator grantor',
    async (id, db) =>
      (await grantorAuthorized(asRoot(db), {
        actorId: id,
        role: 'school_administrator',
        tenantId: TENANT_A,
        organizationId: SCHOOL_A,
        sessionTenantId: TENANT_A,
        now: NOW,
      })) === 'platform_operator',
  ],
  [
    'the invitation ceiling',
    (id, db) =>
      roleGrantInvitationPorts(asRoot(db), () => NOW).withinInviterCeiling({
        tenantId: TENANT_A,
        inviterId: id,
        organizationId: SCHOOL_A,
        capabilityCeilingRef: 'ceiling:school_administrator',
      }),
  ],
  [
    'ending an administrator grant at an exit',
    (id, db) => passes(assertMayEndAdministrator(asPrisma(db), exit(id))),
  ],
  [
    'an exit that would remove an administrator',
    async (id, db) => {
      for (const principal_id of [
        '3c000000-0000-4000-8000-00000000003c',
        '3d000000-0000-4000-8000-00000000003d',
      ])
        seedGrant(db, { principal_id });
      return passes(
        assertAdministratorRemovable(asPrisma(db), {
          ...exit(id),
          principalId: '3c000000-0000-4000-8000-00000000003c',
        }),
      );
    },
  ],
  [
    'the audit search operator lane',
    (id, db) =>
      passes(
        new AuditSearchAuthorityGuard(
          new Reflector(),
          asPrisma(db),
        ).canActivate({
          getHandler: () => AuditSearchSnapshotController.prototype.search,
          getClass: () => AuditSearchSnapshotController,
          // No session tenant: only the profile can say it is a school account.
          switchToHttp: () => ({ getRequest: () => ({ user: { sub: id } }) }),
        } as unknown as ExecutionContext),
      ),
  ],
  [
    'tenant provisioning',
    (id, db) => passes(assertProvisioningOperator(asRoot(db), id, NOW)),
  ],
  [
    'the operation ids GET /me/capabilities publishes',
    async (id, db) =>
      (
        await platformOperatorOperations(asRoot(db), {
          principalId: id,
          published: new Set(ROLE_CAPABILITIES.platform_operator),
          now: NOW,
        })
      ).size > 0,
  ],
  [
    'release ownership',
    async (id, db) =>
      (
        await liveReleaseOwnerGrantRead(asRoot(db), {
          principalId: id,
          now: NOW,
        })
      ).rows.length > 0,
  ],
];

const SOURCE = join(__dirname, '../..');
const ONE =
  /\b(holdsLivePlatformOperator|platformOperatorAuthorityRead|grantorAuthorized|assertMayEndAdministrator|assertProvisioningOperator|holdsOnPlatform|withoutUnprovenPlatformLabels|platformOperatorOperations|platformScopeOperations|liveReleaseOwnerGrantRead|liveOperatorGrants)\(/g;
const OWN =
  /\b(livePlatformRoleGrantRead|livePlatformRoleGrants|liveOperatorGrantRead)\(|role: 'platform_operator'|role = 'platform_operator'/g;

/** [file, calls that reach the one function, direct platform-grant reads]. */
const SITES: Array<[string, number, number]> = [
  ['platform/platform-operator-grant.guard.ts', 1, 0],
  // FR-032: the price list asks through the rostered operator rule.
  ['auth/role-grants/authority-source.operator.helper.ts', 1, 0],
  ['auth/platform-operator-authority.helper.ts', 1, 0],
  ['finance/credit-note-apply.helper.ts', 1, 0],
  ['platform/platform-hod-audit.service.ts', 1, 0],
  ['audit/audit-search-authority.guard.ts', 1, 0],
  ['domain-persistence/tenant-provisioning-operator.helper.ts', 1, 0],
  ['domain-persistence/tenant-provisioning-operator.guard.ts', 1, 0],
  ['domain-persistence/tenant-provisioning-step-up.guard.ts', 1, 0],
  ['domain-persistence/tenant-provisioning-elevation.helper.ts', 1, 0],
  ['domain-persistence/tenant-provisioning.service.ts', 1, 0],
  ['identity/platform-administrator-invitation.helper.ts', 1, 0],
  ['auth/role-grants/role-grant-rules.helper.ts', 1, 0],
  ['auth/role-grants/role-grant-issue.helper.ts', 1, 0],
  ['auth/role-grants/role-grant-revoke.helper.ts', 1, 0],
  ['auth/role-grants/role-grant-invitation.ports.ts', 2, 0],
  ['auth/role-grants/role-grant-module-adapters.ts', 2, 0],
  ['auth/principal-exit-role-grants.helper.ts', 2, 0],
  ['staff/staff-exit-grants.helper.ts', 1, 0],
  // The duplicate-grant refusal and the row this writer creates.
  ['auth/role-grants/platform-grant-issue.helper.ts', 1, 2],
  // The lookup of the grant being revoked.
  ['auth/role-grants/platform-grant-revoke.helper.ts', 3, 1],
  ['auth/role-grants/release-owner-grant.helper.ts', 6, 0],
  ['auth/role-grants/role-grant-list-helper.ts', 0, 0],
  ['auth/role-grants/role-grant-candidates-helper.ts', 0, 0],
  ['ux-journeys/platform-operator-operations.helper.ts', 1, 0],
  ['ux-journeys/verified-release-catalogue.adapter.ts', 2, 0],
  ['ux-journeys/staging-release-catalogue.adapter.ts', 1, 0],
  ['auth/web-ceremonies/web-ceremonies.runtime.ts', 2, 0],
  ['auth/web-credentials/release-control-elevation.helper.ts', 2, 0],
  ['release-authority/release-authority-operator-session.source.ts', 2, 0],
  ['release-authority/control-plane-prerequisite-admission.helper.ts', 3, 0],
  // Ends an inert row, and asks whether any row names an account.
  ['auth/role-grants/platform-grant-ending.helper.ts', 0, 2],
  // Reads that keep seeing the row: a yes refuses or demands more.
  ['identity/identity-recovery-assist-target.helper.ts', 1, 1],
  ['auth/role-grants/platform-account-refusal.helper.ts', 0, 1],
];

const code = (file: string) =>
  readFileSync(join(SOURCE, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/(export )?(async )?function \w+\(/g, 'declaration(');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === 'testing' ? [] : sources(path);
    return /\.ts$/.test(entry.name) &&
      !/\.spec\.|\.test\.|spec-helper|fixtures|^zz-/.test(entry.name)
      ? [relative(SOURCE, path)]
      : [];
  });
}

describe('INV-AUTHZ-355 every site of platform authority', () => {
  it.each(DECISIONS)(
    '%s: a tenant-less holder passes, a school or row-less account does not',
    async (_name, decide) => {
      expect(await decide(OPERATOR, world())).toBe(true);
      expect(await decide(BOUND, world())).toBe(false);
      expect(await decide(ROWLESS, world())).toBe(false);
    },
  );

  it('refuses a row-less account in the one function itself', async () => {
    const db = world();
    // The second filter answers "live", so only the function's own read refuses.
    jest
      .spyOn(db.profiles, 'findMany')
      .mockResolvedValue([
        { id: ROWLESS, status: 'active', archived_at: null },
      ]);
    const held = await platformOperatorAuthorityRead(asRoot(db), {
      principalId: ROWLESS,
      now: NOW,
    });
    expect(held.rows).toEqual([]);
  });

  it('counts only a holder with authority as a live operator', async () => {
    const rows = await liveOperatorGrants(asRoot(world()), NOW);
    expect(rows.map((r) => r.principal_id)).toEqual([OPERATOR]);
  });

  it('keeps demanding a second factor of a school account that holds the row', async () => {
    expect(
      await principalHoldsMfaRequiredRole(
        asRoot(world()),
        TENANT_A,
        BOUND,
        NOW,
      ),
    ).toBe(true);
  });

  it('counts the inert rows for the ledger without touching them', () => {
    const db = new GrantListPostgresFixture();
    db.exec(`CREATE TABLE public.access_grants (id TEXT, principal_id TEXT, scope_kind TEXT, role TEXT, status TEXT, effective_to TIMESTAMPTZ);
      CREATE TABLE public.profiles (id TEXT, tenant_id TEXT);
      CREATE TABLE public.platform_grant_revocations (grant_id TEXT);
      INSERT INTO public.profiles VALUES ('school', 't'), ('operator', NULL), ('revoked', 't');
      INSERT INTO public.access_grants VALUES
        ('1', 'school', 'PLATFORM', 'platform_operator', 'ACTIVE', NULL),
        ('2', 'school', 'PLATFORM', 'platform_release_owner', 'ACTIVE', NULL),
        ('3', 'operator', 'PLATFORM', 'platform_operator', 'ACTIVE', NULL),
        ('4', 'revoked', 'PLATFORM', 'platform_operator', 'ACTIVE', NULL),
        ('5', 'school', 'SCHOOL', 'teacher', 'ACTIVE', NULL),
        ('6', 'gone', 'PLATFORM', 'platform_operator', 'ACTIVE', NULL);
      INSERT INTO public.platform_grant_revocations VALUES ('4');`);
    const [row] = db.query(INERT_ROWS, []);
    expect([Number(row.inert_grants), Number(row.accounts)]).toEqual([3, 2]);
  });

  it.each(SITES)('%s asks the one function', (file, asks, reads) => {
    const text = code(file);
    expect(text.match(ONE)?.length ?? 0).toBe(asks);
    expect(text.match(OWN)?.length ?? 0).toBe(reads);
  });

  it('no other source file reads a platform operator grant', () => {
    const listed = new Set([
      ...SITES.map(([file]) => file),
      // The function itself, and the first-operator writer (a count that
      // only keeps the ceremony closed).
      'auth/role-grants/role-grant.resolver.ts',
      'auth/role-grants/platform-operator-bootstrap.helper.ts',
    ]);
    const unlisted = sources(SOURCE).filter(
      (file) => !listed.has(file) && code(file).match(OWN),
    );
    expect(unlisted).toEqual([]);
  });
});

/**
 * INV-AUTHZ-355: every writer of a profile row in backend/src, backend/scripts
 * and backend/prisma, with the property that keeps it from leaving an account
 * tenant-less with a live platform grant. A new writer turns this red until its
 * property is decided. Edge functions are pinned in
 * profile-row-writers-edge.INV-AUTHZ-355.repo-contract.test.ts (it may read
 * outside backend/) and SQL functions in
 * users/platform-departure.INV-AUTHZ-355.repo-contract.test.ts. The repository root's scripts/ and seed files are not
 * censused.
 */
const BACKEND = join(SOURCE, '..');
const PROFILE_WRITE =
  /\bprofiles\s*\??\.\s*(create|createMany|createManyAndReturn|upsert)\b|from\(\s*['"]profiles['"]\s*\)\s*\.\s*(insert|upsert)\b|INSERT\s+INTO\s+(public\.)?"?profiles\b/gi;

/** [file, writes, the tenant it writes and why no grant comes alive]. */
const PROFILE_WRITERS: Array<[string, number, string]> = [
  [
    'src/auth/role-grants/local-operator-profile.helper.ts',
    1,
    'tenant-less: refuses an account an operator grant names',
  ],
  [
    'src/auth/web-ceremonies/invitation-setup.helper.ts',
    1,
    'tenant-less: makes no row for an account an operator grant names',
  ],
  ['src/guardians/guardian-import.helper.ts', 1, "tenant: the caller's"],
  ['src/misc/misc-staff-import-identity.helper.ts', 1, "tenant: the caller's"],
  [
    'src/onboarding/onboarding-invitation-profile.helper.ts',
    1,
    "tenant: the invitation's",
  ],
  ['src/organization/organization-init.steps.ts', 1, 'tenant: the new one'],
  ['src/staff/staff-identity-attachment.helper.ts', 1, "tenant: the caller's"],
  ['src/users/users-create-school.helper.ts', 1, "tenant: the caller's"],
  [
    'scripts/bootstrap-hosted-operator.mjs',
    1,
    'tenant-less: refuses while any platform grant exists',
  ],
  [
    'scripts/verify_roles.ts',
    1,
    'developer script, run by hand: writes a tenant on create and update',
  ],
  [
    'prisma/fix.ts',
    1,
    'developer script that nothing runs: its update sets status active and no tenant, so it would revive a suspended operator',
  ],
];

function writerFiles(dir: string): string[] {
  return readdirSync(join(BACKEND, dir), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory())
        return /^(testing|node_modules)$/.test(entry.name)
          ? []
          : writerFiles(path);
      return /\.(ts|mjs|cjs|js)$/.test(entry.name) &&
        !/\.spec\.|\.test\.|spec-helper|fixtures|pglite|^zz-/.test(entry.name)
        ? [path]
        : [];
    },
  );
}

const written = (file: string) =>
  readFileSync(join(BACKEND, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

describe('INV-AUTHZ-355 every writer of a profile row', () => {
  const trees = ['src', 'scripts', 'prisma'];

  it('is in the closed list, the stated number of times', () => {
    const found = trees
      .flatMap(writerFiles)
      .map((file) => [file, written(file).match(PROFILE_WRITE)?.length ?? 0])
      .filter(([, writes]) => writes !== 0);
    expect(found.sort()).toEqual(
      PROFILE_WRITERS.map(([file, writes]) => [file, writes]).sort(),
    );
  });

  it('has the hosted bootstrap refuse any platform grant before its write', () => {
    const script = written('scripts/bootstrap-hosted-operator.mjs');
    const read = script.indexOf(
      "FROM public.access_grants WHERE scope_kind = 'PLATFORM' OR role = 'platform_operator'",
    );
    const refusal = script.indexOf(
      'if (prior.rows[0]?.present !== false) refuse();',
    );
    const write = script.indexOf('INSERT INTO public.profiles');
    expect(read).toBeGreaterThan(-1);
    expect(refusal).toBeGreaterThan(read);
    expect(write).toBeGreaterThan(refusal);
  });

  it('has no product caller of the SQL helper that can write a tenant-less row', () => {
    expect(
      sources(SOURCE).filter((file) =>
        code(file).includes('create_profile_for_signup'),
      ),
    ).toEqual([]);
  });
});
