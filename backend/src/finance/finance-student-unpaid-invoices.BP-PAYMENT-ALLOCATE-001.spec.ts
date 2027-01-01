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
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { FinanceStudentUnpaidInvoicesController } from './finance-student-unpaid-invoices.controller';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';

/**
 * FR-022 allocation picker (BP-PAYMENT-ALLOCATE-001):
 * GET /finance/students/{studentId}/invoices/unpaid lists the learner's
 * outstanding invoices that one settlement may be allocated to. It is
 * admitted only by a CURRENT role grant holding BP-PAYMENT-ALLOCATE-001
 * (OWNER-GRANT-001; finance preparer), never by a user_roles label, and the
 * read is predicated on the session tenant AND the granted leaf schools. The
 * REAL route metadata drives the REAL guard.
 */
const STUDENT = '3a000000-0000-4000-8000-00000000003a';
const handler =
  FinanceStudentUnpaidInvoicesController.prototype.getStudentUnpaidInvoices;

const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
const ctx = (req: SchoolCapabilityRequest) =>
  new ExecutionContextHost(
    [req],
    FinanceStudentUnpaidInvoicesController,
    handler,
  );
const request = (
  sub: string,
): SchoolCapabilityRequest & {
  authorizedRoles?: string[];
} => ({ user: { sub, tenant_id: TENANT_A } });

describe('BP-PAYMENT-ALLOCATE-001: the allocation picker read is admitted by the role grant', () => {
  it('BP-PAYMENT-ALLOCATE-001: the route declares the grant capability, not @Roles, behind the guard', () => {
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    expect(
      Reflect.getMetadata(
        SCHOOL_CAPABILITY_KEY,
        FinanceStudentUnpaidInvoicesController,
      ),
    ).toEqual(['BP-PAYMENT-ALLOCATE-001']);
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        FinanceStudentUnpaidInvoicesController,
      ),
    ).toEqual([SupabaseGuard, SchoolCapabilityGuard]);
  });

  it('BP-PAYMENT-ALLOCATE-001: a grant-only finance preparer is admitted and scoped to its grant school only', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_preparer',
      granted_by: ADMIN,
    });
    // Another principal's grant at the sibling school and the same
    // principal's grant in another tenant never widen the scope.
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'finance_preparer',
      organization_id: SCHOOL_A2,
      granted_by: ADMIN,
    });
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_preparer',
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
      granted_by: ADMIN,
    });
    const req = request(STAFF);
    await expect(guardFor(db).canActivate(ctx(req))).resolves.toBe(true);
    const scope = { tenantWide: false, organizationIds: [SCHOOL_A] };
    expect(req.organizationScope).toEqual(scope);

    const invoices = { findUnpaidByStudent: jest.fn(async () => []) };
    const controller = new FinanceStudentUnpaidInvoicesController(
      invoices as never,
    );
    await controller.getStudentUnpaidInvoices(req, STUDENT);
    expect(invoices.findUnpaidByStudent).toHaveBeenCalledWith(
      STAFF,
      STUDENT,
      scope,
      { limit: undefined, after: undefined },
    );
    // The invoice predicate built from that scope names the tenant AND the
    // granted school (Prisma bypasses RLS).
    const where = JSON.stringify(invoiceOrganizationWhere(scope, TENANT_A));
    expect(where).toContain(`{"tenant_id":"${TENANT_A}"}`);
    expect(where).toContain(
      `{"students":{"is":{"organization_id":{"in":["${SCHOOL_A}"]}}}}`,
    );
  });

  it('BP-PAYMENT-ALLOCATE-001: a label-only principal with no grant is refused', async () => {
    const db = grantStoreFake();
    const req = request(STAFF);
    // The former @Roles(ADMIN, FINANCE, BURSAR) labels are not read.
    req.authorizedRoles = ['admin', 'finance', 'bursar'];
    await expect(guardFor(db).canActivate(ctx(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(req.organizationScope).toBeUndefined();
  });

  it('BP-PAYMENT-ALLOCATE-001: a holder of an unrelated capability is refused', async () => {
    const db = grantStoreFake();
    // The school administrator and the finance approver hold neither
    // BP-PAYMENT-ALLOCATE-001 nor any capability this route declares.
    seedGrant(db, { principal_id: ADMIN, role: 'school_administrator' });
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_approver',
      granted_by: ADMIN,
    });
    for (const sub of [ADMIN, STAFF]) {
      await expect(
        guardFor(db).canActivate(ctx(request(sub))),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
  });
});
