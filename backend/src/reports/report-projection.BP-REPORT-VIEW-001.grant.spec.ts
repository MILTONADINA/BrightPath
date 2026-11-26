import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  SchoolCapabilityGuard,
  SCHOOL_CAPABILITY_KEY,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReportProjectionController } from './report-projection.controller';
import { ReportProjectionService } from './report-projection.service';
import {
  clearReportProjectionsForTest,
  registerReportProjection,
  type ReportSourceQuery,
} from './report-projection.registry';

/**
 * Feature 37 FR-012 (BP-REPORT-VIEW-001): "a principal authorized separately
 * in schools A and B MUST receive a complete network projection with
 * source-school attribution ... and removing B authority MUST remove B from
 * rows, counts and exports". GET /reports/:projection is admitted only by a
 * CURRENT role grant holding BP-REPORT-VIEW-001 (OWNER-GRANT-001); the grant
 * confers report.view.<projection> and the source query is predicated on the
 * session tenant AND the granted leaf schools only. The REAL route metadata
 * drives the REAL guard.
 */
const PROJECTION = 'attendance_summary';
const view = ReportProjectionController.prototype.view;

const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
const ctx = (req: SchoolCapabilityRequest) =>
  new ExecutionContextHost([req], ReportProjectionController, view);
const request = (
  sub: string,
): SchoolCapabilityRequest & {
  authorizedRoles?: string[];
} => ({ user: { sub, tenant_id: TENANT_A } });

function registerProjection(seen: ReportSourceQuery[]) {
  registerReportProjection({
    name: PROJECTION,
    capability: `report.view.${PROJECTION}`,
    requiredAuthority: null,
    readSource: jest.fn(async (_prisma, query: ReportSourceQuery) => {
      seen.push(query);
      return [];
    }),
  });
}

describe('BP-REPORT-VIEW-001: GET /reports/:projection is admitted by the role grant', () => {
  afterEach(() => clearReportProjectionsForTest());

  it('BP-REPORT-VIEW-001: the route declares the grant capability, not @Roles, behind the guard', () => {
    expect(Reflect.getMetadata(ROLES_KEY, view)).toBeUndefined();
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, ReportProjectionController),
    ).toEqual(['BP-REPORT-VIEW-001']);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, ReportProjectionController),
    ).toEqual([SupabaseGuard, SchoolCapabilityGuard]);
  });

  it('BP-REPORT-VIEW-001: a grant-only holder is admitted and the projection reads its grant school only', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    // Another principal's grant at the sibling school and the same
    // principal's grant in another tenant never widen the scope.
    seedGrant(db, { principal_id: STAFF, organization_id: SCHOOL_A2 });
    seedGrant(db, {
      principal_id: ADMIN,
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    });
    const req = request(ADMIN);
    await expect(guardFor(db).canActivate(ctx(req))).resolves.toBe(true);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });

    const seen: ReportSourceQuery[] = [];
    registerProjection(seen);
    const prisma = {
      report_projection_versions: {
        findFirst: jest.fn(async () => ({ version: 1, rule_version: 'r1' })),
      },
    };
    const controller = new ReportProjectionController(
      new ReportProjectionService(prisma as never),
    );
    const out = await controller.view(
      { projection: PROJECTION } as never,
      {} as never,
      req,
    );
    expect(out.projection).toBe(PROJECTION);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toEqual(
      expect.objectContaining({
        tenantId: TENANT_A,
        organizationIds: [SCHOOL_A],
      }),
    );
  });

  it('BP-REPORT-VIEW-001: a label-only principal with no grant is refused', async () => {
    const db = grantStoreFake();
    const req = request(ADMIN);
    // A user_roles label is not read by the guard.
    req.authorizedRoles = ['admin', 'school_admin', 'principal'];
    await expect(guardFor(db).canActivate(ctx(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(req.organizationScope).toBeUndefined();
  });

  it('BP-REPORT-VIEW-001: a holder of an unrelated capability is refused', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_preparer',
      organization_id: SCHOOL_A2,
      granted_by: ADMIN,
    });
    await expect(
      guardFor(db).canActivate(ctx(request(STAFF))),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-REPORT-VIEW-001: without the guard-attached grant no report capability is conferred', async () => {
    const reports = { view: jest.fn(async () => ({})) };
    const controller = new ReportProjectionController(reports as never);
    const req: SchoolCapabilityRequest = {
      user: { sub: ADMIN, tenant_id: TENANT_A },
      schoolCapabilityGrants: [
        {
          organizationId: SCHOOL_A,
          role: 'school_administrator',
          capability: 'BP-AUDIT-SEARCH-001',
        },
      ],
    };
    await controller.view(
      { projection: PROJECTION } as never,
      {} as never,
      req,
    );
    expect(reports.view).toHaveBeenCalledWith(
      expect.objectContaining({ capabilities: [], organizationIds: [] }),
      PROJECTION,
      {},
    );
  });
});
