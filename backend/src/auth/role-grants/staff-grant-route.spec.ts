/**
 * Feature 30 FR-073: what the staff grant admission changes in RolesGuard, and
 * what it leaves alone.
 */
import {
  Logger,
  NotFoundException,
  type ExecutionContext,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import {
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
} from '../../common/organization-scope.helper';
import { APP_ROLES, normalizeRole, ROLE_ALIASES } from '../app-roles';
import {
  authorizeRoleRows,
  grantsFromRoleRows,
} from '../authorization-snapshot.helper';
import {
  grantTables,
  staffGrant,
  TEACHER,
} from '../../lms/lms-named-grant.spec-helper';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from '../relationship-authorized-organization.decorator';
import { requestSnapshotReads } from '../request-snapshot-prisma.spec-helper';
import { ROLES_KEY } from '../roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../roles.guard';
import { SKIP_ROLES_KEY } from '../skip-roles.decorator';
import {
  reachRows,
  STAFF_GRANT_ROUTE,
  STAFF_GRANT_ROW,
  type StaffGrantRequest,
  type RouteSchool,
} from './staff-grant-route';
import { pathSchool } from './staff-route-schools';

const SCHOOL = 'school-x';
const OTHER = 'school-y';

interface World {
  labels?: Array<{ role: string; organization_id: string | null }>;
  declared?: boolean;
  staff?: boolean;
  user?: Record<string, unknown>;
  body?: Record<string, unknown>;
  school?: RouteSchool;
}

function world(options: World = {}) {
  const reads = requestSnapshotReads();
  const reader = grantTables(options.staff === false ? [] : [staffGrant()]);
  const prisma = {
    ...reads,
    ...reader,
    profiles: { ...reads.profiles, findFirst: reader.profiles.findFirst },
    organizations: {
      ...reads.organizations,
      findFirst: reader.organizations.findFirst,
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue(options.labels ?? []),
      findFirst: jest.fn(),
    },
    schools: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const metadata: Record<string, unknown> = {
    [ROLES_KEY]: [APP_ROLES.TEACHER],
    [STAFF_GRANT_ROUTE]:
      options.declared === false
        ? undefined
        : {
            school: options.school ?? (() => Promise.resolve(SCHOOL)),
            refuse: () => new NotFoundException('declared refusal'),
          },
    [SKIP_ROLES_KEY]: undefined,
    [RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY]: undefined,
  };
  const reflector = {
    get: jest.fn(),
    getAllAndOverride: jest.fn((key: string) => metadata[key]),
  } as unknown as Reflector;
  const request = {
    user: { sub: TEACHER, tenant_id: 'tenant-1', ...options.user },
    headers: {},
    query: {},
    params: {},
    body: options.body ?? {},
  } as unknown as RoleScopedRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
  return {
    run: () => new RolesGuard(reflector, prisma as never).canActivate(context),
    request: request as StaffGrantRequest,
  };
}

const REFUSED = { response: { code: 'OPERATION.NOT_PERMITTED' } };
const DECLARED = { response: { message: 'declared refusal' } };

describe('FR-073 AS-R9-AC2 staff grant admission at the role refusal', () => {
  it('admits a staff member on a declared route with that one school and no role', async () => {
    const w = world();
    await expect(w.run()).resolves.toBe(true);
    expect(w.request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
    expect(w.request.authorizedRoleRows).toEqual([]);
    expect(w.request.staffGrantSchool).toBe(SCHOOL);
  });

  it('refuses the same person on a route that declares nothing', async () => {
    const w = world({ declared: false });
    await expect(w.run()).rejects.toMatchObject(REFUSED);
    expect(w.request.staffGrantSchool).toBeUndefined();
  });

  it('decides a label holder on a declared route as before', async () => {
    const w = world({
      labels: [{ role: 'teacher', organization_id: OTHER }],
    });
    await expect(w.run()).resolves.toBe(true);
    expect(w.request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [OTHER],
    });
    expect(w.request.staffGrantSchool).toBeUndefined();
  });

  it.each([
    ['an impersonated session (BM-100)', { user: { actorSub: 'support-1' } }],
    ['a person with no staff grant', { staff: false }],
    [
      'a request that also names another school',
      // The named-school reader takes ids in their real shape only.
      { body: { organization_id: '33333333-3333-4333-8333-333333333333' } },
    ],
    ['a school that cannot be found', { school: () => Promise.resolve(null) }],
  ] as [string, World][])(
    "answers %s with the route's own refusal and logs one denial",
    async (_c, options) => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      await expect(world(options).run()).rejects.toMatchObject(DECLARED);
      const lines = warn.mock.calls
        .map((call) => String(call[0]))
        .filter((line) => line.includes('authz_denied'));
      warn.mockRestore();
      expect(lines).toHaveLength(1);
      // Event, route template, reason and request id: nothing that names a
      // tenant, school, person or record.
      expect(Object.keys(JSON.parse(lines[0]) as object).sort()).toEqual([
        'event',
        'reason',
        'request_id',
        'route',
      ]);
      expect(lines[0]).not.toMatch(/tenant-1|u-teacher|school-x|school-y/);
    },
  );

  it('takes the school from a named path parameter (membership routes)', async () => {
    const id = '44444444-4444-4444-8444-444444444444';
    const school = pathSchool('schoolId');
    expect(school.pathParam).toBe('schoolId');
    const at = (params: Record<string, string>) =>
      school({
        request: { params } as unknown as RoleScopedRequest,
        prisma: {} as never,
        tenantId: 'tenant-1',
      });
    await expect(at({ schoolId: id })).resolves.toBe(id);
    await expect(at({ schoolId: 'not-an-id' })).resolves.toBeNull();
    await expect(at({ id })).resolves.toBeNull();
  });
});

describe('FR-073 the staff_grant row satisfies no role comparison', () => {
  const rows = reachRows({
    authorizedRoleRows: [],
    staffGrantSchool: SCHOOL,
  } as StaffGrantRequest);
  const appRoles = Object.values(APP_ROLES);

  it('is one row at the admitted school, under no app role or alias', () => {
    expect(rows).toEqual([{ role: STAFF_GRANT_ROW, organization_id: SCHOOL }]);
    expect(appRoles).not.toContain(STAFF_GRANT_ROW);
    expect(Object.keys(ROLE_ALIASES)).not.toContain(STAFF_GRANT_ROW);
    expect(normalizeRole(STAFF_GRANT_ROW)).toBeNull();
  });

  it('authorises no route, capability or snapshot grant for any app role', () => {
    for (const role of appRoles) {
      expect(authorizeRoleRows(rows, [role]).authorizedRoleRows).toEqual([]);
      expect(roleRowsAuthorizingCapabilities(rows, [role])).toEqual([]);
    }
    expect(grantsFromRoleRows('tenant-1', rows, appRoles)).toEqual([]);
  });

  it('counts only as a row at that school', () => {
    expect(rolesEffectiveInOrganization(rows, SCHOOL)).toEqual([
      STAFF_GRANT_ROW,
    ]);
    expect(rolesEffectiveInOrganization(rows, OTHER)).toEqual([]);
    expect(scopeFromRoleRows(rows)).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
  });

  it('adds nothing for a caller who was not admitted on a grant', () => {
    const own = [{ role: 'teacher', organization_id: OTHER }];
    expect(reachRows({ authorizedRoleRows: own })).toEqual(own);
  });
});
