/**
 * Feature 01 FR-019-AC-003 (features/feature-01-academic-publication.md): a
 * student or guardian session without a staff publication grant is refused
 * both reads the portal grade list makes — GET /assessments and GET
 * academic-publication/grades/published. The portal half is
 * apps/portal/src/tests/components/assessments/GradesTable.test.tsx.
 */
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentListReadGuard } from '../assessments/assessments-list-read.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import {
  grantStoreFake,
  SCHOOL_A,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import { FakeAcademicDb } from './academic-publication.spec-helper';

const SESSION = '5e000000-0000-4000-8000-000000000001';
const SESSIONS = ['student', 'parent'] as const;

/** A signed-in learner or guardian: a role label and no access grant at all. */
function listRead(role: (typeof SESSIONS)[number]) {
  const roleRows = [{ role, organization_id: SCHOOL_A }];
  const prisma = Object.assign(grantStoreFake(), {
    user_roles: { findMany: jest.fn(async () => roleRows) },
  });
  const req: RoleScopedRequest = {
    user: { sub: SESSION, tenant_id: TENANT_A },
  };
  const snapshot: RequestAuthorizationSnapshot = {
    kind: 'request',
    subjectId: SESSION,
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
    roleRows,
    mfa: { requireMfa: false, factor: null, sessionProven: true },
    sessionRevoked: false,
  };
  attachSnapshot(req, snapshot);
  const context = {
    getHandler: () => AssessmentsReadController.prototype.findAll,
    getClass: () => AssessmentsReadController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  const guard = new AssessmentListReadGuard(new Reflector(), prisma as never);
  return { guard, context };
}

describe('FR-019-AC-003 a learner or guardian session and the portal grade list reads', () => {
  it.each(SESSIONS)(
    'FR-019-AC-003 refuses a %s session the assessment list',
    async (role) => {
      const { guard, context } = listRead(role);

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );

  it.each(SESSIONS)(
    'FR-019-AC-003 refuses a %s session the published grade read',
    async (role) => {
      // Even a live grant row under the learner or guardian label carries no
      // publication capability: a role name grants nothing.
      const db = new FakeAcademicDb();
      db.tables.access_grants = [
        {
          id: '5e000000-0000-4000-8000-000000000002',
          tenant_id: TENANT_A,
          scope_kind: 'SCHOOL',
          organization_id: SCHOOL_A,
          principal_id: SESSION,
          role,
          status: 'ACTIVE',
          effective_from: new Date(Date.now() - 86_400_000),
          effective_to: null,
        },
      ];
      const request = {
        user: { sub: SESSION, tenant_id: TENANT_A },
        authorizedRoles: [role],
        organizationScope: { tenantWide: false, organizationIds: [] },
      } as never;

      await expect(
        admitAcademicOperation(
          db.asPrisma(),
          request,
          OPS.GRADE_PUBLISHED_READ,
        ),
      ).rejects.toMatchObject({ code: 'ACADEMIC.CAPABILITY.NOT_GRANTED' });
    },
  );
});
