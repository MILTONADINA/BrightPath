import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { EnrolmentExitReadGuard } from './enrolment-exit-read.guard';
import { EnrolmentExitController } from './enrolment-exit.controller';
import { EnrolmentExitService } from './enrolment-exit.service';
import { domainPersistenceActor } from '../domain-persistence/domain-persistence-identity.helper';

function fixture({
  label = false,
  granted = true,
  school = SCHOOL_A,
  impersonated = false,
} = {}) {
  const db = grantStoreFake();
  if (granted) seedGrant(db, {});
  const req: RoleScopedRequest = {
    user: {
      sub: ADMIN,
      tenant_id: TENANT_A,
      ...(impersonated ? { actorSub: 'support' } : {}),
    },
  };
  const snapshot: RequestAuthorizationSnapshot = {
    kind: 'request',
    subjectId: ADMIN,
    tenantId: TENANT_A,
    leafSchoolId: SCHOOL_A,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set(),
    takenAt: new Date().toISOString(),
    sessionId: null,
    principalTenantId: TENANT_A,
    profile: {
      found: true,
      status: 'active',
      tenantId: TENANT_A,
      organizationId: SCHOOL_A,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    roleRows: label ? [{ role: 'admin', organization_id: SCHOOL_A2 }] : [],
    mfa: { requireMfa: false, factor: null, sessionProven: true },
    sessionRevoked: false,
  };
  attachSnapshot(req, snapshot);
  const student_enrollments = {
    findFirst: jest.fn().mockResolvedValue({
      id: 'enrolment',
      student_id: 'student',
      students: { organization_id: school },
    }),
  };
  const enrolment_exits = {
    findFirst: jest.fn().mockResolvedValue({
      id: 'exit',
      tenant_id: TENANT_A,
      organization_id: school,
      enrolment_id: 'enrolment',
      effective_at: new Date('2026-11-01'),
      reason_code: 'voluntary',
      reason_text: null,
      created_at: new Date('2026-11-01'),
      request_digest: 'digest',
    }),
  };
  const prisma = Object.assign(db, {
    student_enrollments,
    enrolment_exits,
    membership_end_events: { findMany: jest.fn().mockResolvedValue([]) },
  });
  const context: ExecutionContext = {
    getHandler: () => EnrolmentExitController.prototype.read,
    getClass: () => EnrolmentExitController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  const guard = new EnrolmentExitReadGuard(new Reflector(), prisma as never);
  const service = new EnrolmentExitService(prisma as never, {} as never);
  return { req, prisma, context, guard, service };
}

it('INV-AUTHZ-046 existing label path keeps its original scope without unioning grant schools', async () => {
  const { req, prisma, context, guard, service } = fixture({
    label: true,
    school: SCHOOL_A2,
  });
  await expect(guard.canActivate(context)).resolves.toBe(true);
  expect(req.organizationScope).toEqual({
    tenantWide: false,
    organizationIds: [SCHOOL_A2],
  });
  expect(prisma.access_grants.findMany).not.toHaveBeenCalled();
  await expect(
    service.read(domainPersistenceActor(req), 'enrolment'),
  ).resolves.toMatchObject({ exit_id: 'exit' });
});
it('INV-AUTHZ-046 grant-only caller reads its own withdrawal effect in granted school', async () => {
  const { req, prisma, context, guard, service } = fixture();
  await expect(guard.canActivate(context)).resolves.toBe(true);
  expect(req.organizationScope).toEqual({
    tenantWide: false,
    organizationIds: [SCHOOL_A],
  });
  await expect(
    service.read(domainPersistenceActor(req), 'enrolment'),
  ).resolves.toMatchObject({ exit_id: 'exit' });
  expect(prisma.student_enrollments.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        id: 'enrolment',
        tenant_id: TENANT_A,
        students: { tenant_id: TENANT_A, organization_id: { in: [SCHOOL_A] } },
      },
    }),
  );
  expect(prisma.enrolment_exits.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        enrolment_id: 'enrolment',
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
      },
    }),
  );
});
it('INV-AUTHZ-046 another school enrolment answers 404 and never reads its exit', async () => {
  const { req, prisma, context, guard, service } = fixture({
    school: SCHOOL_A2,
  });
  await guard.canActivate(context);
  await expect(
    service.read(domainPersistenceActor(req), 'enrolment'),
  ).rejects.toMatchObject({ status: 404 });
  expect(prisma.enrolment_exits.findFirst).not.toHaveBeenCalled();
});
it('INV-AUTHZ-046 no grant and no label returns 403', async () => {
  const { context, guard } = fixture({ granted: false });
  await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
    ForbiddenException,
  );
});
it('INV-AUTHZ-046 impersonated request is refused even with label and grant', async () => {
  const { context, guard, prisma } = fixture({
    label: true,
    impersonated: true,
  });
  await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
    ForbiddenException,
  );
  expect(prisma.access_grants.findMany).not.toHaveBeenCalled();
});
it('INV-AUTHZ-046 additive guard is wired only to the exit read', () => {
  expect(
    Reflect.getMetadata(
      GUARDS_METADATA,
      EnrolmentExitController.prototype.read,
    ),
  ).toContain(EnrolmentExitReadGuard);
  expect(
    Reflect.getMetadata(
      GUARDS_METADATA,
      EnrolmentExitController.prototype.withdraw,
    ),
  ).not.toContain(EnrolmentExitReadGuard);
});
