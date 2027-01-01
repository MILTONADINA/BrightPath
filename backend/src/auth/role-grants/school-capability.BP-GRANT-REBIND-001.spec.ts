import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { schoolCapabilityGrants } from './school-capability-grants.helper';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from './school-capability.guard';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

const DAY = 86_400_000;

function ctx(req: SchoolCapabilityRequest): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function guardFor(
  db: ReturnType<typeof grantStoreFake>,
  caps: string[] | undefined,
) {
  const reflector = { getAllAndOverride: () => caps } as unknown as Reflector;
  return new SchoolCapabilityGuard(reflector, db as never);
}

describe('BP-GRANT-REBIND-001 list A capability decisions come from the role-grant store', () => {
  it('a live teacher grant answers its school for a teacher capability, and only that school', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    const grants = await schoolCapabilityGrants(db as never, {
      tenantId: TENANT_A,
      principalId: STAFF,
      capabilities: ['BP-ATTENDANCE-COMMIT-001'],
    });
    expect(grants).toEqual([
      {
        organizationId: SCHOOL_A,
        role: 'teacher',
        requiresFactor: true,
        capability: 'BP-ATTENDANCE-COMMIT-001',
      },
    ]);
  });

  it.each([
    ['revoked', 'revoked'],
    ['expired', { effective_to: new Date(Date.now() - DAY) }],
    ['not yet effective', { effective_from: new Date(Date.now() + DAY) }],
    ['fenced (status not ACTIVE)', { status: 'FENCED' }],
    ['other tenant', { tenant_id: TENANT_B }],
  ])('a %s grant answers nothing', async (_label, over) => {
    const db = grantStoreFake();
    const row = seedGrant(db, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
      ...(over === 'revoked' ? {} : (over as object)),
    });
    if (over === 'revoked') {
      db.access_grant_revocations.rows.push({
        tenant_id: TENANT_A,
        grant_id: row.id,
      });
    }
    const grants = await schoolCapabilityGrants(db as never, {
      tenantId: TENANT_A,
      principalId: STAFF,
      capabilities: ['BP-ATTENDANCE-COMMIT-001'],
    });
    expect(grants).toEqual([]);
  });

  it('a role whose catalogue lacks the capability answers nothing (a teacher never approves grades)', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'finance_preparer',
      granted_by: ADMIN,
    });
    const approve = (
      p: string,
      c: 'BP-GRADE-APPROVE-001' | 'BP-FIN-CORRECTION-001:APPROVE',
    ) =>
      schoolCapabilityGrants(db as never, {
        tenantId: TENANT_A,
        principalId: p,
        capabilities: [c],
      });
    expect(await approve(STAFF, 'BP-GRADE-APPROVE-001')).toEqual([]);
    expect(await approve(STAFF_2, 'BP-FIN-CORRECTION-001:APPROVE')).toEqual([]);
  });

  it('the guard admits a grant holder and narrows the school scope to the granted schools', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
      organization_id: SCHOOL_A2,
    });
    const req: SchoolCapabilityRequest = {
      user: { sub: STAFF, tenant_id: TENANT_A },
    };
    await expect(
      guardFor(db, ['BP-ATTENDANCE-SESSION-001']).canActivate(ctx(req)),
    ).resolves.toBe(true);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A2],
    });
    expect(req.schoolCapabilityGrants?.map((g) => g.role)).toEqual(['teacher']);
  });

  it('the guard refuses without a grant, whatever user_roles says (no label table is read)', async () => {
    const db = grantStoreFake();
    const userRoles = {
      findMany: jest.fn(async () => [
        { role: 'admin', organization_id: SCHOOL_A },
      ]),
    };
    Object.assign(db, { user_roles: userRoles });
    const req: SchoolCapabilityRequest = {
      user: { sub: STAFF, tenant_id: TENANT_A },
    };
    await expect(
      guardFor(db, ['BP-ATTENDANCE-SESSION-001']).canActivate(ctx(req)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(userRoles.findMany).not.toHaveBeenCalled();
  });

  it('the guard refuses a handler that declares no capability (fail closed)', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    const req: SchoolCapabilityRequest = {
      user: { sub: STAFF, tenant_id: TENANT_A },
    };
    await expect(
      guardFor(db, undefined).canActivate(ctx(req)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
