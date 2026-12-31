/**
 * Feature 30 FR-075a: the owner path runs only where the role gate would refuse,
 * so a caller whose label already authorises the route is decided exactly as
 * before, the recorded owner included.
 */
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { APP_ROLES } from '../app-roles';
import { requestSnapshotReads } from '../request-snapshot-prisma.spec-helper';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from '../relationship-authorized-organization.decorator';
import { ROLES_KEY } from '../roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../roles.guard';
import { SKIP_ROLES_KEY } from '../skip-roles.decorator';
import { RECORDED_TENANT_OWNER_ROUTE } from './recorded-owner-route.helper';

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const RECORD = {
  tenant_id: 'tenant-1',
  owner_person_id: 'user-1',
  recorded_at: new Date('2020-01-01T00:00:00Z'),
  ended_at: null,
};

function world(
  labels: Array<{ role: string; organization_id: string | null }>,
) {
  const reads = requestSnapshotReads();
  const prisma = {
    ...reads,
    user_roles: {
      findMany: jest.fn().mockResolvedValue(labels),
      findFirst: jest.fn(),
    },
    organizations: {
      ...reads.organizations,
      findMany: jest.fn().mockResolvedValue([]),
    },
    schools: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_owner_records: { findFirst: jest.fn().mockResolvedValue(RECORD) },
  };
  const metadata: Record<string, unknown> = {
    [ROLES_KEY]: [APP_ROLES.OWNER],
    [RECORDED_TENANT_OWNER_ROUTE]: true,
    [SKIP_ROLES_KEY]: undefined,
    [RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY]: undefined,
  };
  const reflector = {
    get: jest.fn(),
    getAllAndOverride: jest.fn((key: string) => metadata[key]),
  } as unknown as Reflector;
  const request = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    headers: {},
    query: {},
    params: {},
    body: {},
  } as unknown as RoleScopedRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
  return {
    guard: new RolesGuard(reflector, prisma as never),
    context,
    request,
  };
}

describe('FR-075a the owner path runs only at a role refusal', () => {
  it('keeps the school scope of a recorded owner whose label authorises the route', async () => {
    const w = world([{ role: 'owner', organization_id: SCHOOL }]);
    await expect(w.guard.canActivate(w.context)).resolves.toBe(true);
    expect(w.request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
  });

  it.each([
    ['no role row', []],
    [
      'only a label the route does not accept',
      [{ role: 'teacher', organization_id: SCHOOL }],
    ],
  ])(
    'gives the recorded owner with %s the tenant scope',
    async (_c, labels) => {
      const w = world(labels);
      await expect(w.guard.canActivate(w.context)).resolves.toBe(true);
      expect(w.request.organizationScope).toEqual({
        tenantWide: true,
        organizationIds: [],
      });
    },
  );
});
