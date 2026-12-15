import { NotFoundException } from '@nestjs/common';
import { execFileSync } from 'node:child_process';
import { asPrisma } from '../common/testing/in-memory-where';
import { assertNamedSchoolsGranted } from './role-grants/school-capability-scope.helper';
import {
  NO_SCHOOL_NAMED,
  ROUTE_ADMISSION_OPERATION,
  assertSnapshotCoversNamedOrganizations,
  attachAuthorizationSnapshot,
  authorizeRoleRows,
  buildRequestAuthorizationSnapshot,
  crossTenantTargetProven,
  getNamedOrganizationIds,
  getSuppliedTenantClaim,
  grantsFromRoleRows,
  isDeclaredResourceTarget,
  opaqueRef,
  resolveNamedOrganizations,
  roleCapability,
  snapshotAdmitsRoute,
  snapshotVerdict,
} from './authorization-snapshot.helper';
import { APP_ROLES } from './app-roles';
import type { RoleScopedRequest } from './roles.guard';

const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const NOW = new Date('2026-11-12T10:00:00.000Z');

function snapshotFor(
  rows: Array<{ role: string; organization_id: string | null }>,
  options: {
    tenantId?: string;
    named?: string[];
    required?: (typeof APP_ROLES)[keyof typeof APP_ROLES][];
  } = {},
) {
  const required = options.required ?? [APP_ROLES.ADMIN];
  const { authorizedRoleRows } = authorizeRoleRows(rows, required);
  return buildRequestAuthorizationSnapshot({
    principalId: 'user-1',
    sessionId: 'session-1',
    tenantId: 'tenantId' in options ? options.tenantId : 'tenant-1',
    authorizedRoleRows,
    requiredRoles: required,
    tenantClaim: undefined,
    declaredCrossTenantTarget: false,
    namedOrganizationIds: options.named ?? [],
    now: NOW,
  });
}

function requestWith(
  over: Partial<Record<'params' | 'query' | 'body' | 'headers', unknown>>,
): RoleScopedRequest {
  return {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    params: {},
    query: {},
    body: {},
    headers: {},
    ...over,
  } as unknown as RoleScopedRequest;
}

describe('FR-008 authorization snapshot (authorization-snapshot.helper)', () => {
  it('builds one deeply frozen snapshot from live rows only', () => {
    const snapshot = snapshotFor([
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.authority)).toBe(true);
    expect(Object.isFrozen(snapshot.authority.grants)).toBe(true);
    expect(Object.isFrozen(snapshot.authority.grants[0])).toBe(true);
    expect(Object.isFrozen(snapshot.target.namedOrganizationIds)).toBe(true);
    expect(snapshot.authority).toEqual(
      expect.objectContaining({
        principalId: 'user-1',
        sessionId: 'session-1',
        tenantId: 'tenant-1',
        entitlements: [],
        publishedOperations: [ROUTE_ADMISSION_OPERATION],
        elevation: null,
      }),
    );
    expect(snapshot.authority.grants).toEqual([
      {
        capability: roleCapability(APP_ROLES.ADMIN),
        tenantId: 'tenant-1',
        scope: 'SCHOOL',
        organizationId: SCHOOL_A,
        resourceId: null,
      },
    ]);
  });

  it('keeps each grant paired with its own row organization (no union)', () => {
    const grants = grantsFromRoleRows(
      'tenant-1',
      [
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'admin', organization_id: null },
      ],
      [APP_ROLES.ADMIN],
    );
    expect(grants).toEqual([
      expect.objectContaining({ scope: 'SCHOOL', organizationId: SCHOOL_A }),
      expect.objectContaining({ scope: 'TENANT', organizationId: null }),
    ]);
  });

  it('only rows whose own role authorizes the route become grants', () => {
    const { authorizedRoleRows, authorizedRoles } = authorizeRoleRows(
      [
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'student', organization_id: SCHOOL_B },
        { role: 'not-a-role', organization_id: null },
      ],
      [APP_ROLES.ADMIN],
    );
    expect(authorizedRoleRows).toEqual([
      { role: 'admin', organization_id: SCHOOL_A },
    ]);
    expect(authorizedRoles).toEqual([APP_ROLES.ADMIN]);
  });

  it('admits a route only through a live grant for the tenant', () => {
    expect(
      snapshotAdmitsRoute(
        snapshotFor([{ role: 'admin', organization_id: SCHOOL_A }]),
        NOW,
      ),
    ).toBe(true);
    expect(
      snapshotAdmitsRoute(
        snapshotFor([{ role: 'admin', organization_id: null }]),
        NOW,
      ),
    ).toBe(true);
    expect(
      snapshotAdmitsRoute(
        snapshotFor([{ role: 'teacher', organization_id: SCHOOL_A }]),
        NOW,
      ),
    ).toBe(false);
  });

  it('a tenantless snapshot carries no grant and admits nothing', () => {
    const snapshot = snapshotFor([{ role: 'admin', organization_id: null }], {
      tenantId: undefined,
    });
    expect(snapshot.authority.tenantId).toBeNull();
    expect(snapshot.authority.grants).toEqual([]);
    expect(snapshotAdmitsRoute(snapshot, NOW)).toBe(false);
    expect(snapshotVerdict(snapshot, SCHOOL_A, NOW)).toEqual(
      expect.objectContaining({ allowed: false, denial: 'NO_TENANT' }),
    );
  });

  it('a school grant covers only its own leaf; a tenant grant covers every leaf', () => {
    const school = snapshotFor([{ role: 'admin', organization_id: SCHOOL_A }]);
    expect(snapshotVerdict(school, SCHOOL_A, NOW).allowed).toBe(true);
    expect(snapshotVerdict(school, SCHOOL_B, NOW)).toEqual(
      expect.objectContaining({ allowed: false, denial: 'NO_LIVE_GRANT' }),
    );
    expect(snapshotVerdict(school, NO_SCHOOL_NAMED, NOW).allowed).toBe(false);

    const tenant = snapshotFor([{ role: 'admin', organization_id: null }]);
    expect(snapshotVerdict(tenant, SCHOOL_B, NOW).allowed).toBe(true);
  });

  it('attaches the snapshot read-only, non-enumerable, and replaces it on re-evaluation', () => {
    const request = requestWith({});
    const first = snapshotFor([{ role: 'admin', organization_id: SCHOOL_A }]);
    attachAuthorizationSnapshot(request, first);
    expect(request.authorizationSnapshot).toBe(first);
    expect(Object.keys(request)).not.toContain('authorizationSnapshot');
    expect(() => {
      (request as { authorizationSnapshot: unknown }).authorizationSnapshot =
        null;
    }).toThrow(TypeError);

    const second = snapshotFor([]);
    attachAuthorizationSnapshot(request, second);
    expect(request.authorizationSnapshot).toBe(second);
  });

  it('records the named targets without treating them as grants', () => {
    const snapshot = snapshotFor(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      {
        named: [SCHOOL_B],
      },
    );
    expect(snapshot.target.namedOrganizationIds).toEqual([SCHOOL_B]);
    expect(
      snapshot.authority.grants.some((g) => g.organizationId === SCHOOL_B),
    ).toBe(false);
  });
});

describe('FR-009 revocation and named-school enforcement', () => {
  const logger = { warn: jest.fn() };
  const prismaWith = (
    organizations: Array<{ id: string }>,
    schools: Array<{ id: string; organization_id: string | null }> = [],
  ) => ({
    organizations: { findMany: jest.fn().mockResolvedValue(organizations) },
    schools: { findMany: jest.fn().mockResolvedValue(schools) },
  });

  beforeEach(() => logger.warn.mockReset());

  it('a revoked leaf grant leaves a fresh snapshot with nothing to admit', () => {
    const before = snapshotFor([{ role: 'admin', organization_id: SCHOOL_A }]);
    const after = snapshotFor([]);
    expect(snapshotVerdict(before, SCHOOL_A, NOW).allowed).toBe(true);
    expect(snapshotVerdict(after, SCHOOL_A, NOW).allowed).toBe(false);
    expect(snapshotAdmitsRoute(after, NOW)).toBe(false);
  });

  it('denies a named foreign school under explicit tenant predicates and logs opaquely', async () => {
    const prisma = prismaWith([{ id: SCHOOL_B }]);
    const snapshot = snapshotFor(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      {
        named: [SCHOOL_B],
      },
    );
    await expect(
      assertSnapshotCoversNamedOrganizations(
        prisma as never,
        snapshot,
        NOW,
        logger,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.organizations.findMany).toHaveBeenCalledWith({
      where: { id: { in: [SCHOOL_B] }, tenant_id: 'tenant-1' },
      select: { id: true },
      take: 1,
    });
    const logged = String(logger.warn.mock.calls[0][0]);
    expect(logged).not.toContain(SCHOOL_B);
    expect(logged).not.toContain('user-1');
    expect(logged).toContain(opaqueRef('user-1'));
  });

  it('proves tenant ownership even when every named school is covered', async () => {
    const prisma = prismaWith([{ id: SCHOOL_B }]);
    const snapshot = snapshotFor([{ role: 'admin', organization_id: null }], {
      named: [SCHOOL_B],
    });
    await expect(
      assertSnapshotCoversNamedOrganizations(
        prisma as never,
        snapshot,
        NOW,
        logger,
      ),
    ).resolves.toBeUndefined();
    expect(prisma.organizations.findMany).toHaveBeenCalledWith({
      where: { id: { in: [SCHOOL_B] }, tenant_id: 'tenant-1' },
      select: { id: true },
      take: 1,
    });
  });

  it('hides a named id that is not an organization or school of this tenant', async () => {
    const prisma = prismaWith([], []);
    const snapshot = snapshotFor(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      {
        named: [SCHOOL_B],
      },
    );
    await expect(
      assertSnapshotCoversNamedOrganizations(
        prisma as never,
        snapshot,
        NOW,
        logger,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.schools.findMany).toHaveBeenCalledWith({
      where: { id: { in: [SCHOOL_B] }, tenant_id: 'tenant-1' },
      select: { id: true, organization_id: true },
      take: 1,
    });
  });

  it('maps a named school to its organization and refuses an ambiguous one', async () => {
    await expect(
      resolveNamedOrganizations(
        prismaWith(
          [],
          [{ id: 'school-row', organization_id: SCHOOL_B }],
        ) as never,
        'tenant-1',
        ['school-row'],
      ),
    ).resolves.toEqual([SCHOOL_B]);
    await expect(
      resolveNamedOrganizations(
        prismaWith([], [{ id: 'school-row', organization_id: null }]) as never,
        'tenant-1',
        ['school-row'],
      ),
    ).rejects.toThrow('School not found');
  });
});

describe('SEC-069 UUID casing after PostgreSQL round trips', () => {
  const own = 'abcdefab-cdef-4abc-8def-abcdefabcdef';
  const sibling = 'bcdefabc-defa-4bcd-8efa-bcdefabcdefa';
  const profile = 'cdefabcd-efab-4cde-8fab-cdefabcdefab';
  const siblingProfile = 'defabcde-fabc-4def-8abc-defabcdefabc';
  const foreign = 'efabcdef-abcd-4efa-8bcd-efabcdefabcd';
  const missing = 'fabcdefa-bcde-4fab-8cde-fabcdefabcde';
  const tenant = '10000000-0000-4000-8000-000000000001';
  const forms = [
    (id: string) => id,
    (id: string) => id.toUpperCase(),
    (id: string) =>
      id.replace(/[a-f]/g, (c, i: number) => (i % 2 ? c.toUpperCase() : c)),
  ];
  type DbRow = { id: string; organization_id: string | null };
  let reads: Record<string, DbRow[]>;
  beforeAll(() => {
    // Query actual UUID columns, not string-equality mocks. Cache each single-id
    // SQL result so both guards see PostgreSQL's canonical lowercase output.
    reads = JSON.parse(
      execFileSync(
        process.execPath,
        [
          '-e',
          `
      const { PGlite } = require('@electric-sql/pglite');
      (async () => { const db = new PGlite();
        try {
          const [own, sibling, profile, siblingProfile, foreign, missing, tenant, ids] = JSON.parse(process.argv[1]);
          await db.exec('CREATE TABLE organizations (id uuid, tenant_id uuid); CREATE TABLE schools (id uuid, tenant_id uuid, organization_id uuid)');
          await db.query('INSERT INTO organizations VALUES ($1, $3), ($2, $3), ($4, $5)', [own, sibling, tenant, foreign, missing]);
          await db.query('INSERT INTO schools VALUES ($1, $3, $4), ($2, $3, $5), ($6, $7, $6)', [profile, siblingProfile, tenant, own, sibling, foreign, missing]);
          const reads = {};
          for (const table of ['organizations', 'schools']) {
            for (const id of ids) {
              reads[table + ':' + id] = (await db.query('SELECT * FROM ' + table + ' WHERE id = $1::uuid AND tenant_id = $2::uuid', [id, tenant])).rows;
            }
          }
          console.log(JSON.stringify(reads));
        } finally { await db.close(); }
      })().catch(error => { console.error(error); process.exitCode = 1; });
    `,
          JSON.stringify([
            own,
            sibling,
            profile,
            siblingProfile,
            foreign,
            missing,
            tenant,
            [own, sibling, profile, siblingProfile, foreign, missing].flatMap(
              (id) => forms.map((form) => form(id)),
            ),
          ]),
        ],
        { encoding: 'utf8', timeout: 60000 },
      ),
    );
  }, 60000);
  const reader = (table: string) => ({
    findMany: jest.fn(
      async ({
        where,
        take,
      }: {
        where: { id: { in: string[] }; tenant_id: string };
        take: number;
      }) => {
        expect(where.tenant_id).toBe(tenant);
        return where.id.in
          .flatMap((id) => {
            const result = reads[table + ':' + id];
            if (!result) throw new Error('Unexpected UUID lookup');
            return result;
          })
          .slice(0, take);
      },
    ),
  });
  it.each(
    forms.flatMap((form, index) => [
      {
        casing: ['lower', 'upper', 'mixed'][index],
        kind: 'organization',
        id: form(own),
        denied: form(sibling),
        form,
      },
      {
        casing: ['lower', 'upper', 'mixed'][index],
        kind: 'profile',
        id: form(profile),
        denied: form(siblingProfile),
        form,
      },
    ]),
  )(
    '$casing $kind accepts only the authorized caller in both guards',
    async ({ id, denied, form }) => {
      const prisma = asPrisma({
        organizations: reader('organizations'),
        schools: reader('schools'),
      });
      const logger = { warn: jest.fn() };
      const checks = [
        (target: string, granted: string) =>
          assertSnapshotCoversNamedOrganizations(
            prisma,
            snapshotFor([{ role: 'admin', organization_id: granted }], {
              tenantId: tenant,
              named: [target],
            }),
            NOW,
            logger,
          ),
        (target: string, granted: string) =>
          assertNamedSchoolsGranted(
            prisma,
            { query: { schoolId: target } },
            {
              tenantId: tenant,
              principalId: 'user-1',
              grantedSchools: [granted],
              relationshipAuthorizedParams: [],
            },
            logger,
          ),
      ];
      for (const check of checks) {
        await expect(check(id, own)).resolves.toBeUndefined();
        await expect(check(id, sibling)).rejects.toThrow(
          new NotFoundException('School not found'),
        );
        for (const target of [denied, form(foreign), form(missing)]) {
          await expect(check(target, own)).rejects.toThrow(
            new NotFoundException('School not found'),
          );
        }
      }
      await expect(
        resolveNamedOrganizations(prisma, tenant, [
          own,
          own.toUpperCase(),
          profile,
          profile.toUpperCase(),
        ]),
      ).resolves.toEqual([own]);
      await expect(
        assertSnapshotCoversNamedOrganizations(
          prisma,
          snapshotFor([{ role: 'admin', organization_id: own }], {
            tenantId: tenant,
            named: [id, denied],
          }),
          NOW,
          logger,
        ),
      ).rejects.toThrow(new NotFoundException('School not found'));
    },
  );
});

describe('request target extraction (spoof detection only)', () => {
  it('reads the client tenant claim header > query > body', () => {
    expect(
      getSuppliedTenantClaim(
        requestWith({
          headers: { 'x-tenant-id': 'h' },
          query: { tenant_id: 'q' },
        }),
      ),
    ).toEqual({ key: 'x-tenant-id', source: 'header', value: 'h' });
    expect(
      getSuppliedTenantClaim(requestWith({ query: { tenantId: 'q' } })),
    ).toEqual({ key: 'tenantId', source: 'query', value: 'q' });
    expect(
      getSuppliedTenantClaim(requestWith({ body: { tenant_id: 'b' } })),
    ).toEqual({ key: 'tenant_id', source: 'body', value: 'b' });
    expect(getSuppliedTenantClaim(requestWith({}))).toBeUndefined();
  });

  it('never treats a header as a declared cross-tenant resource target', () => {
    const metadata = { query: ['tenant_id'], body: ['tenantId'] };
    expect(
      isDeclaredResourceTarget(
        { key: 'x-tenant-id', source: 'header', value: 't' },
        metadata as never,
      ),
    ).toBe(false);
    expect(
      isDeclaredResourceTarget(
        { key: 'tenant_id', source: 'query', value: 't' },
        metadata as never,
      ),
    ).toBe(true);
    expect(
      isDeclaredResourceTarget(
        { key: 'tenant_id', source: 'query', value: 't' },
        undefined,
      ),
    ).toBe(false);
  });

  it('collects UUID school ids and defers relationship-authorized params', () => {
    const request = requestWith({
      params: { organizationId: SCHOOL_A },
      query: { school_id: SCHOOL_B, orgId: 'not-a-uuid' },
      headers: { 'x-school-id': SCHOOL_B },
    });
    expect(getNamedOrganizationIds(request, []).sort()).toEqual(
      [SCHOOL_A, SCHOOL_B].sort(),
    );
    expect(getNamedOrganizationIds(request, ['organizationId'])).toEqual([
      SCHOOL_B,
    ]);
  });

  it('proves a cross-tenant target only for a global platform admin', () => {
    const globalRow = [{ role: 'platform_admin', organization_id: null }];
    expect(
      crossTenantTargetProven(undefined, [APP_ROLES.PLATFORM_ADMIN], globalRow),
    ).toBe(true);
    expect(
      crossTenantTargetProven(
        'tenant-1',
        [APP_ROLES.PLATFORM_ADMIN],
        globalRow,
      ),
    ).toBe(false);
    expect(
      crossTenantTargetProven(undefined, [APP_ROLES.ADMIN], globalRow),
    ).toBe(false);
    expect(
      crossTenantTargetProven(
        undefined,
        [APP_ROLES.PLATFORM_ADMIN],
        [{ role: 'platform_admin', organization_id: SCHOOL_A }],
      ),
    ).toBe(false);
  });

  it('opaqueRef never echoes the raw identifier', () => {
    expect(opaqueRef('user-1')).not.toContain('user-1');
    expect(opaqueRef('user-1')).toHaveLength(12);
    expect(opaqueRef(undefined)).toBe('none');
  });
});
