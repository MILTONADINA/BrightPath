/**
 * OWNER-GRANT-001 Option A, discriminating fact for the portal landing fix.
 *
 * An administrator who arrives the real way (invitation -> setup ->
 * acceptance) holds authority only as a live `access_grants` SCHOOL grant of
 * the first-school catalogue (first-school-role.catalogue.ts) and has NO
 * legacy user_roles row. The legacy @Roles guard reads only user_roles, so it
 * refuses that principal even on a route whose list A operation the grant
 * holds (BP-LEARNER-ONBOARD-BATCH-001 -> POST /enrollments/batches, a
 * class-level @Roles(UserRole.ADMIN)). A role label or rank creates no
 * authority and the guard is not widened here: the portal must not infer a
 * legacy role from a grant, it routes on the capability projection instead.
 */
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../roles.guard';
import { requestSnapshotReads } from '../request-snapshot-prisma.spec-helper';
// A route still on LIST_A_LABEL_GATED_ALLOWLIST: the learner-batch routes this spec used were
// converted to grants in #683, so they no longer exercise the legacy @Roles path.
import { AcademicCalendarVersionController } from '../../academic-versions/academic-calendar-version.controller';
import { ROLE_CAPABILITIES } from './first-school-role.catalogue';

const PRINCIPAL = 'grant-only-admin';
const TENANT = 'tenant-1';
const SCHOOL = 'school-1';

function liveSchoolAdministratorGrant() {
  return {
    id: 'grant-1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    principal_id: PRINCIPAL,
    role: 'school_administrator',
    granted_by: 'operator-1',
    effective_from: new Date('2026-11-01T00:00:00Z'),
    effective_to: null,
  };
}

function prismaFor(grants: 'school_admin_grant' | 'none') {
  const reads = requestSnapshotReads({
    tenantId: TENANT,
    organizationId: SCHOOL,
  });
  // No legacy user_roles row at all: the principal is grant-only.
  reads.user_roles.findMany.mockResolvedValue([]);
  reads.access_grants.findMany = jest.fn(
    async (args: {
      where?: { scope_kind?: string; tenant_id?: string | null };
    }) =>
      grants === 'school_admin_grant' &&
      args?.where?.scope_kind === 'SCHOOL' &&
      args.where.tenant_id === TENANT
        ? [liveSchoolAdministratorGrant()]
        : [],
  );
  return reads;
}

function contextFor(): ExecutionContext {
  const request = {
    user: { sub: PRINCIPAL },
    headers: {},
    query: {},
    body: {},
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => AcademicCalendarVersionController.prototype.createDraft,
    getClass: () => AcademicCalendarVersionController,
  } as ExecutionContext;
}

describe('legacy @Roles guard vs a first-school access grant (OWNER-GRANT-001 A)', () => {
  it('the grant holds the list A operation the guarded route serves', () => {
    expect(ROLE_CAPABILITIES.school_administrator).toContain(
      'BP-ACADEMIC-CALENDAR-001',
    );
  });

  it('refuses a principal whose only authority is a live school_administrator grant', async () => {
    const prisma = prismaFor('school_admin_grant');
    const guard = new RolesGuard(new Reflector(), prisma as never);

    const outcome = guard.canActivate(contextFor());

    await expect(outcome).rejects.toBeInstanceOf(ForbiddenException);
    await expect(outcome).rejects.toThrow('No roles assigned to this user');
    // The live grant WAS read for this request (snapshot MFA population), so
    // the refusal is not a missing read: the guard simply never counts it.
    expect(prisma.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          scope_kind: 'SCHOOL',
          role: 'school_administrator',
          principal_id: PRINCIPAL,
        }),
      }),
    );
    // Only user_roles feeds the role decision, in the principal tenant.
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: PRINCIPAL, tenant_id: TENANT },
      }),
    );
  });

  it('a legacy admin row on the same route is admitted (the refusal is the grant-only shape)', async () => {
    const prisma = prismaFor('none');
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: TENANT, organization_id: null },
    ]);
    const guard = new RolesGuard(new Reflector(), prisma as never);

    await expect(guard.canActivate(contextFor())).resolves.toBe(true);
  });
});
