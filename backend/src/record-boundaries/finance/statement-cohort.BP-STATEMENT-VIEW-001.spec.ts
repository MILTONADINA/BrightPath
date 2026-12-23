import {
  ForbiddenException,
  NotFoundException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
  table,
} from '../../auth/role-grants/role-grants.spec-helper';
import { invoiceOrganizationWhere } from '../../finance/finance-organization-scope.helper';
import { RecordBoundaryStatementCohortController } from './statement-cohort.controller';
import type { RecordBoundaryStatementCohortService } from './statement-cohort.service';

/**
 * Row 41 BP-STATEMENT-VIEW-001 behaviour: GET /finance/statements/:studentId
 * is admitted only by a current school grant whose closed catalogue entry
 * holds the capability, and the statement read then carries exactly the
 * granted school. A user_roles label (even a tenant-wide admin row) admits
 * nothing, and a grant whose role lacks the capability is refused.
 */
const STUDENT = '3a000000-0000-4000-8000-00000000003a';

function context(req: SchoolCapabilityRequest): ExecutionContext {
  return {
    getHandler: () => RecordBoundaryStatementCohortController.prototype.page,
    getClass: () => RecordBoundaryStatementCohortController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
}

function fixture(
  grant: Record<string, unknown> | null,
  over: Partial<SchoolCapabilityRequest> = {},
) {
  const db = grantStoreFake();
  if (grant) seedGrant(db, grant);
  const labels = jest
    .fn()
    .mockResolvedValue([{ role: 'admin', organization_id: null }]);
  // `schools` backs the named-school resolution of an id that is not a
  // tenant organization (a foreign or unknown school id).
  const prisma = Object.assign(db, {
    user_roles: { findMany: labels },
    schools: table([], []),
  });
  const req: SchoolCapabilityRequest = {
    user: { sub: ADMIN, tenant_id: TENANT_A },
    params: { studentId: STUDENT },
    ...over,
  };
  const guard = new SchoolCapabilityGuard(new Reflector(), prisma as never);
  const page = jest.fn().mockResolvedValue({ data: [] });
  const statements: Pick<RecordBoundaryStatementCohortService, 'page'> = {
    page,
  };
  const controller = new RecordBoundaryStatementCohortController(
    statements as never,
  );
  return { req, guard, labels, page, controller };
}

it.each(['finance_preparer', 'finance_approver'])(
  'BP-STATEMENT-VIEW-001: a %s grant admits the page and scopes the read to that school only',
  async (role) => {
    const { req, guard, page, controller } = fixture({ role });
    await expect(guard.canActivate(context(req))).resolves.toBe(true);
    await controller.page(req as never, STUDENT, {} as never);
    expect(page).toHaveBeenCalledTimes(1);
    const [tenantId, studentId, scope] = page.mock.calls[0];
    expect([tenantId, studentId]).toEqual([TENANT_A, STUDENT]);
    expect(scope).toEqual({ tenantWide: false, organizationIds: [SCHOOL_A] });
    // The scope the read receives predicates the granted school, unlike the
    // tenant-wide role-label scope the page used to receive.
    expect(invoiceOrganizationWhere(scope, TENANT_A)).not.toEqual(
      invoiceOrganizationWhere(
        { tenantWide: true, organizationIds: [] },
        TENANT_A,
      ),
    );
    expect(JSON.stringify(invoiceOrganizationWhere(scope, TENANT_A))).toContain(
      SCHOOL_A,
    );
    expect(
      JSON.stringify(invoiceOrganizationWhere(scope, TENANT_A)),
    ).not.toContain(SCHOOL_A2);
  },
);

it.each([
  ['a tenant-wide admin role label and no grant', null],
  ['a school_administrator grant (no statement capability)', {}],
  ['a teacher grant', { role: 'teacher' }],
  [
    'a revoked finance_preparer grant',
    { role: 'finance_preparer', status: 'REVOKED' },
  ],
])(
  'BP-STATEMENT-VIEW-001: %s is refused before any read',
  async (_l, grant) => {
    const { req, guard, labels, page } = fixture(grant);
    await expect(guard.canActivate(context(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(labels).not.toHaveBeenCalled();
    expect(page).not.toHaveBeenCalled();
  },
);

it('BP-STATEMENT-VIEW-001: a grant at a sibling school scopes the read to that school, never to SCHOOL_A', async () => {
  const { req, guard, page, controller } = fixture({
    role: 'finance_preparer',
    organization_id: SCHOOL_A2,
  });
  await expect(guard.canActivate(context(req))).resolves.toBe(true);
  await controller.page(req as never, STUDENT, {} as never);
  const scope = page.mock.calls[0][2];
  expect(scope).toEqual({ tenantWide: false, organizationIds: [SCHOOL_A2] });
  expect(
    JSON.stringify(invoiceOrganizationWhere(scope, TENANT_A)),
  ).not.toContain(SCHOOL_A);
});

it.each([
  [
    'a finance_preparer grant held in another tenant (TENANT_B, SCHOOL_B)',
    {
      role: 'finance_preparer',
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    },
    {},
  ],
  [
    'a session in another tenant, with the grant held in TENANT_A',
    { role: 'finance_preparer' },
    { user: { sub: ADMIN, tenant_id: TENANT_B } },
  ],
  [
    'a supplied query tenant_id that differs from the session tenant',
    { role: 'finance_preparer' },
    { query: { tenant_id: TENANT_B } },
  ],
  [
    'a supplied x-tenant-id header that differs from the session tenant',
    { role: 'finance_preparer' },
    { headers: { 'x-tenant-id': TENANT_B } },
  ],
])(
  'BP-STATEMENT-VIEW-001 cross-tenant: %s is refused before any read',
  async (_l, grant, over) => {
    const { req, guard, labels, page } = fixture(grant, over);
    await expect(guard.canActivate(context(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(labels).not.toHaveBeenCalled();
    expect(page).not.toHaveBeenCalled();
    expect(req.organizationScope).toBeUndefined();
  },
);

it.each([
  ['a sibling school of the same tenant (SCHOOL_A2)', SCHOOL_A2],
  ['a school of another tenant (SCHOOL_B)', SCHOOL_B],
])(
  'BP-STATEMENT-VIEW-001 cross-school: a SCHOOL_A grant naming %s is refused before any read',
  async (_l, school) => {
    const { req, guard, labels, page } = fixture(
      { role: 'finance_preparer' },
      { query: { school_id: school } },
    );
    await expect(guard.canActivate(context(req))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(labels).not.toHaveBeenCalled();
    expect(page).not.toHaveBeenCalled();
    expect(req.organizationScope).toBeUndefined();
  },
);
