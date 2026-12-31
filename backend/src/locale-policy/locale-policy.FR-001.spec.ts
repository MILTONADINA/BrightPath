import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import {
  actorInSchool,
  mockPrisma,
  SCHOOL,
  SIBLING_SCHOOL,
  STRUCTURE,
  TENANT,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { assertSchoolInScope } from './locale-policy-request';

/**
 * FR-001 (BP-GLOBAL-AC-003): tenant, school and actor come from the verified
 * principal and the capability scope; every query predicates tenant AND school;
 * cross-scope references are denied with a non-leaking error.
 */
function context(handlerOp: string | undefined, user: Record<string, unknown>) {
  const req: Record<string, unknown> = { user };
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(handlerOp),
  } as unknown as Reflector;
  const ctx = {
    // A real context always names its handler; this one is the list route.
    getHandler: () => ({ name: 'list' }),
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { req, reflector, ctx };
}

describe('FR-001 server-derived scope and explicit predicates', () => {
  it('[BP-GLOBAL-AC-003 FR-001] refuses every operation while no stored grant holds the capability', async () => {
    const { reflector, ctx } = context('LOCALE_LEVEL_STRUCTURE_READ', {
      sub: 'a',
      tenant_id: TENANT,
    });
    const guard = new LocalePolicyCapabilityGuard(
      reflector,
      new LocalePolicyCapabilityService({
        access_grants: { findMany: () => Promise.resolve([]) },
      } as never),
    );
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('[BP-GLOBAL-AC-003 FR-001] sets the request scope to exactly the schools where the capability is held', async () => {
    const { req, reflector, ctx } = context('LOCALE_LEVEL_STRUCTURE_READ', {
      sub: 'a',
      tenant_id: TENANT,
    });
    const capability = {
      organizationsWith: jest.fn().mockResolvedValue([SCHOOL]),
    };
    const guard = new LocalePolicyCapabilityGuard(
      reflector,
      capability as unknown as LocalePolicyCapabilityService,
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(capability.organizationsWith).toHaveBeenCalledWith(
      TENANT,
      'a',
      'academic.level.read',
      false,
      // feature 24 LG-6: the read is held by the role that writes the record.
      'BP-ACADEMIC-LEVEL-001',
    );
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
  });

  it('[BP-GLOBAL-AC-003 FR-001] fails closed without a tenant in the principal', async () => {
    const { reflector, ctx } = context('LOCALE_LEVEL_STRUCTURE_READ', {
      sub: 'a',
    });
    const capability = {
      organizationsWith: jest.fn().mockResolvedValue([SCHOOL]),
    };
    const guard = new LocalePolicyCapabilityGuard(
      reflector,
      capability as unknown as LocalePolicyCapabilityService,
    );
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(capability.organizationsWith).not.toHaveBeenCalled();
  });

  it('[BP-GLOBAL-AC-003 FR-001] answers the uniform not-found for a sibling school and for a missing or tenant-wide scope', () => {
    const scope = actorInSchool().scope;
    expect(() => assertSchoolInScope(scope, SIBLING_SCHOOL)).toThrow(
      NotFoundException,
    );
    expect(() => assertSchoolInScope(undefined, SCHOOL)).toThrow(
      NotFoundException,
    );
    expect(() =>
      assertSchoolInScope({ tenantWide: true, organizationIds: [] }, SCHOOL),
    ).toThrow(NotFoundException);
    expect(() => assertSchoolInScope(scope, SCHOOL)).not.toThrow();
  });

  it('[BP-GLOBAL-AC-003 FR-001] predicates tenant AND school on reads, and a foreign id reads as not-found', async () => {
    const db = mockPrisma();
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    await expect(
      service.get(actorInSchool(), STRUCTURE, SCHOOL),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.academic_level_structures.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: STRUCTURE, tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
    await service.list(actorInSchool(), SCHOOL);
    expect(db.academic_level_structures.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
  });

  it('[BP-GLOBAL-AC-003 FR-001] never reads a sibling school even when the client names it', async () => {
    const db = mockPrisma();
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    await expect(
      service.list(actorInSchool(), SIBLING_SCHOOL),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.academic_level_structures.findMany).not.toHaveBeenCalled();
  });
});
