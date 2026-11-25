import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_SEARCH_CAPABILITY,
  AuditSearchAuthorityGuard,
  type AuditSearchAuthorityRequest,
} from './audit-search-authority.guard';
import { AuditSearchSnapshotController } from './audit-search-snapshot.controller';

const schoolCapabilityGrants = jest.fn();
const livePlatformRoleGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));
jest.mock('../auth/role-grants/school-capability-scope.helper', () => ({
  assertNoSuppliedTenantMismatch: jest.requireActual(
    '../auth/role-grants/school-capability-scope.helper',
  ).assertNoSuppliedTenantMismatch,
  assertNamedSchoolsGranted: () => Promise.resolve(),
}));
jest.mock('../auth/role-grants/role-grant.resolver', () => ({
  ...jest.requireActual('../auth/role-grants/role-grant.resolver'),
  livePlatformRoleGrants: (...args: unknown[]) =>
    livePlatformRoleGrants(...args) as unknown,
}));

const prisma = {} as PrismaService;
const handler = AuditSearchSnapshotController.prototype.search;
const ctx = (req: AuditSearchAuthorityRequest) =>
  ({
    getHandler: () => handler,
    getClass: () => AuditSearchSnapshotController,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
  }) as unknown as ExecutionContext;
const guard = () => new AuditSearchAuthorityGuard(new Reflector(), prisma);

describe('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 audit search authority (grant store, never a role label)', () => {
  beforeEach(() => {
    schoolCapabilityGrants.mockReset();
    livePlatformRoleGrants.mockReset();
  });

  it('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 the route declares exactly the audit-search capability', () => {
    expect(Reflect.getMetadata('schoolGrantCapability', handler)).toEqual([
      AUDIT_SEARCH_CAPABILITY,
    ]);
    expect(
      Reflect.getMetadata(
        'schoolGrantCapability',
        AuditSearchSnapshotController.prototype.createSnapshot,
      ),
    ).toEqual([AUDIT_SEARCH_CAPABILITY]);
  });

  it('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 a school grant admits the school lane, scoped to the granted schools only', async () => {
    schoolCapabilityGrants.mockResolvedValue([
      { organizationId: 's1', capability: AUDIT_SEARCH_CAPABILITY },
    ]);
    const req: AuditSearchAuthorityRequest = {
      user: { sub: 'a1', tenant_id: 't1' },
    };
    await expect(guard().canActivate(ctx(req))).resolves.toBe(true);
    expect(req.auditSearchOperator).toBe(false);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: ['s1'],
    });
    expect(schoolCapabilityGrants).toHaveBeenCalledWith(prisma, {
      tenantId: 't1',
      principalId: 'a1',
      capabilities: [AUDIT_SEARCH_CAPABILITY],
    });
    expect(livePlatformRoleGrants).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 a tenant caller with no grant is refused, whatever role label it carries', async () => {
    schoolCapabilityGrants.mockResolvedValue([]);
    const req = {
      user: { sub: 'a1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'school_admin', organization_id: 's1' }],
    } as AuditSearchAuthorityRequest;
    await expect(guard().canActivate(ctx(req))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 a tenant caller never reaches the operator lane, even holding a platform grant', async () => {
    schoolCapabilityGrants.mockResolvedValue([]);
    livePlatformRoleGrants.mockResolvedValue([{ id: 'g1' }]);
    const req: AuditSearchAuthorityRequest = {
      user: { sub: 'op', tenant_id: 't1' },
    };
    await expect(guard().canActivate(ctx(req))).rejects.toThrow(
      ForbiddenException,
    );
    expect(req.auditSearchOperator).toBe(false);
  });

  it('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 a tenantless principal with a live PLATFORM operator grant is the operator lane', async () => {
    livePlatformRoleGrants.mockResolvedValue([{ id: 'g1' }]);
    const req: AuditSearchAuthorityRequest = { user: { sub: 'op' } };
    await expect(guard().canActivate(ctx(req))).resolves.toBe(true);
    expect(req.auditSearchOperator).toBe(true);
    expect(req.organizationScope).toBeUndefined();
    expect(livePlatformRoleGrants).toHaveBeenCalledWith(prisma, {
      principalId: 'op',
      now: expect.any(Date),
    });
  });

  it('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 a tenantless principal without a live grant is refused even with a platform_admin label', async () => {
    livePlatformRoleGrants.mockResolvedValue([]);
    const req = {
      user: { sub: 'op' },
      authorizedRoleRows: [{ role: 'platform_admin', organization_id: null }],
    } as AuditSearchAuthorityRequest;
    await expect(guard().canActivate(ctx(req))).rejects.toThrow(
      ForbiddenException,
    );
    expect(req.auditSearchOperator).toBe(false);
  });

  it('OWNER-GRANT-001 BP-AUDIT-SEARCH-001 an impersonated tenantless request is refused before any grant is read', async () => {
    livePlatformRoleGrants.mockResolvedValue([{ id: 'g1' }]);
    const req: AuditSearchAuthorityRequest = {
      user: { sub: 'target', actorSub: 'op', impersonationSessionId: 'imp-1' },
    };
    await expect(guard().canActivate(ctx(req))).rejects.toThrow(
      ForbiddenException,
    );
    expect(livePlatformRoleGrants).not.toHaveBeenCalled();
    expect(req.auditSearchOperator).toBe(false);
  });
});
