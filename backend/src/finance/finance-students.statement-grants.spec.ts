import {
  ForbiddenException,
  NotFoundException,
  type ExecutionContext,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapabilityGuard,
  SCHOOL_CAPABILITY_KEY,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  OUTSIDER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { matches, asPrisma, type Row } from '../common/testing/in-memory-where';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import { FinanceStudentStatementGuard } from './finance-student-statement.guard';

const STUDENT_A = '3a000000-0000-4000-8000-00000000003a';
const STUDENT_A2 = '3c000000-0000-4000-8000-00000000003c';
const STUDENT_B = '3b000000-0000-4000-8000-00000000003b';
const SCHOOL_PROFILE_A = '4a000000-0000-4000-8000-00000000004a';
const routes = ['listForStatements', 'statement'] as const;
type Route = (typeof routes)[number];

function fixture(grants: Row[] = [{ role: 'finance_preparer' }]) {
  const db = grantStoreFake();
  grants.forEach((grant) => seedGrant(db, grant));
  const student = (
    id: string,
    tenant_id: string,
    organization_id: string,
    profiles: Row | null,
  ) => ({
    id,
    tenant_id,
    organization_id,
    deleted_at: null,
    admission_number: id,
    first_name: 'Test',
    last_name: 'Learner',
    created_at: new Date('2026-01-01'),
    organizations: {
      tenant_id,
      schools:
        organization_id === SCHOOL_A
          ? { id: SCHOOL_PROFILE_A, tenant_id }
          : null,
    },
    profiles,
  });
  const rows = [
    student(STUDENT_A, TENANT_A, SCHOOL_A, {
      tenant_id: TENANT_A,
      full_name: 'Test A',
      email: 'a@example.test',
    }),
    student(STUDENT_A2, TENANT_A, SCHOOL_A2, null),
    student(STUDENT_B, TENANT_B, SCHOOL_B, null),
  ];
  const labels = jest
    .fn()
    .mockResolvedValue([{ role: 'admin', organization_id: null }]);
  const students = {
    findFirst: jest.fn((args: { where: Row }) =>
      Promise.resolve(rows.find((row) => matches(row, args.where)) ?? null),
    ),
    findMany: jest.fn((args: { where: Row; take: number }) =>
      Promise.resolve(
        rows.filter((row) => matches(row, args.where)).slice(0, args.take),
      ),
    ),
    count: jest.fn((args: { where: Row }) =>
      Promise.resolve(rows.filter((row) => matches(row, args.where)).length),
    ),
  };
  const ledgerRead = jest.fn().mockResolvedValue([]);
  const raw = Object.assign(db, {
    user_roles: { findMany: labels },
    schools: table(
      [
        {
          id: SCHOOL_PROFILE_A,
          tenant_id: TENANT_A,
          organization_id: SCHOOL_A,
        },
      ],
      [],
    ),
    students,
    invoices: { findMany: ledgerRead, groupBy: ledgerRead },
    payments: { findMany: ledgerRead },
    $queryRaw: jest.fn().mockResolvedValue([]),
  });
  const prisma = asPrisma(raw);
  raw.$transaction.mockImplementation(
    (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma),
  );
  const controller = new FinanceStudentsController(
    new FinanceStudentsService(prisma),
  );
  const guard = new FinanceStudentStatementGuard(new Reflector(), prisma);
  const req: SchoolCapabilityRequest = {
    user: { sub: ADMIN, tenant_id: TENANT_A },
  };
  const contextFor = (route: Route) =>
    ({
      getHandler: () => FinanceStudentsController.prototype[route],
      getClass: () => FinanceStudentsController,
      switchToHttp: () => ({ getRequest: () => req }),
    }) as ExecutionContext;
  async function invoke(
    route: Route,
    target = STUDENT_A,
    query: { school_id?: string; limit?: number; after?: string } = {},
  ) {
    req.params = route === 'statement' ? { studentId: target } : {};
    req.query = query;
    await guard.canActivate(contextFor(route));
    return route === 'statement'
      ? controller.statement(req as never, target)
      : controller.listForStatements(req as never, { limit: 100, ...query });
  }
  return {
    req,
    invoke,
    guard,
    contextFor,
    students,
    ledgerRead,
    labels,
    raw,
    controller,
  };
}

describe('statement route grant boundary', () => {
  it.each(routes)(
    '%s is wired to the school grant, not a role-label guard',
    (route) => {
      const handler = FinanceStudentsController.prototype[route];
      const classGuards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, FinanceStudentsController) ?? [];
      const methodGuards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
      expect([...classGuards, ...methodGuards]).toContain(SupabaseGuard);
      expect([...classGuards, ...methodGuards]).toContain(
        FinanceStudentStatementGuard,
      );
      expect(FinanceStudentStatementGuard.prototype).toBeInstanceOf(
        SchoolCapabilityGuard,
      );
      expect([...classGuards, ...methodGuards]).not.toContain(RolesGuard);
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
      expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handler)).toEqual([
        'BP-STATEMENT-VIEW-001',
      ]);
    },
  );

  it.each(routes)(
    '%s admits a grant-only finance preparer without reading role labels',
    async (route) => {
      const f = fixture();
      await expect(f.invoke(route)).resolves.toBeDefined();
      expect(f.req.organizationScope).toEqual({
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      });
      expect(f.labels).not.toHaveBeenCalled();
      expect(f.raw.profiles.findUnique).not.toHaveBeenCalled();
    },
  );

  it.each(routes)(
    '%s guard admits the legitimate finance preparer (INV-SEC-003)',
    async (route) => {
      const f = fixture();
      await expect(f.guard.canActivate(f.contextFor(route))).resolves.toBe(
        true,
      );
    },
  );

  it.each(routes)('%s admits a finance approver grant', async (route) => {
    const f = fixture([{ role: 'finance_approver' }]);
    await expect(f.invoke(route)).resolves.toBeDefined();
    expect(f.labels).not.toHaveBeenCalled();
  });

  it.each(routes)(
    '%s refuses a tenant-wide admin label without a grant',
    async (route) => {
      const f = fixture([]);
      await expect(f.invoke(route)).rejects.toBeInstanceOf(ForbiddenException);
      expect(f.students.findMany).not.toHaveBeenCalled();
      expect(f.students.findFirst).not.toHaveBeenCalled();
      expect(f.ledgerRead).not.toHaveBeenCalled();
    },
  );

  it.each(routes)(
    '%s refuses a revoked, missing-capability or other-tenant grant',
    async (route) => {
      for (const grant of [
        { role: 'finance_preparer', status: 'REVOKED' },
        { role: 'school_administrator' },
        {
          role: 'finance_preparer',
          tenant_id: TENANT_B,
          organization_id: SCHOOL_B,
        },
      ]) {
        const f = fixture([grant]);
        await expect(f.invoke(route)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
        expect(f.students.findMany).not.toHaveBeenCalled();
        expect(f.ledgerRead).not.toHaveBeenCalled();
      }
    },
  );
});

describe('statement school and tenant predicates', () => {
  it('a tenant-B grant-only caller reads its own student but cannot read tenant A', async () => {
    const f = fixture([
      {
        role: 'finance_preparer',
        tenant_id: TENANT_B,
        organization_id: SCHOOL_B,
        principal_id: OUTSIDER,
      },
    ]);
    f.req.user = { sub: OUTSIDER, tenant_id: TENANT_B };
    await expect(f.invoke('statement', STUDENT_B)).resolves.toBeDefined();
    f.ledgerRead.mockClear();
    await expect(f.invoke('statement', STUDENT_A)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(f.ledgerRead).not.toHaveBeenCalled();
    expect(f.students.findFirst).toHaveBeenLastCalledWith({
      where: {
        id: STUDENT_A,
        tenant_id: TENANT_B,
        deleted_at: null,
        organization_id: { in: [SCHOOL_B] },
      },
      select: { id: true },
    });
  });

  it.each([STUDENT_A2, STUDENT_B, '3d000000-0000-4000-8000-00000000003d'])(
    'refuses out-of-scope or missing student %s before reading the ledger',
    async (target) => {
      const f = fixture();
      await expect(f.invoke('statement', target)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(f.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: target,
          tenant_id: TENANT_A,
          deleted_at: null,
          organization_id: { in: [SCHOOL_A] },
        },
        select: { id: true },
      });
      expect(f.ledgerRead).not.toHaveBeenCalled();
    },
  );

  it('predicates every ledger row and total on the session tenant and granted school', async () => {
    const f = fixture();
    const result = await f.invoke('statement');
    expect(result).toMatchObject({
      meta: { authorization: { scope: 'school' }, complete: true },
    });
    expect(f.ledgerRead).toHaveBeenCalledTimes(3);
    for (const [args] of f.ledgerRead.mock.calls as [{ where: Row }][]) {
      expect(args.where).toMatchObject({
        tenant_id: TENANT_A,
        student_id: STUDENT_A,
      });
      expect(JSON.stringify(args.where)).toContain(SCHOOL_A);
      expect(JSON.stringify(args.where)).not.toContain(SCHOOL_A2);
    }
  });

  it.each([SCHOOL_A2, SCHOOL_B])(
    'refuses the ungranted picker school %s',
    async (school_id) => {
      const f = fixture();
      await expect(
        f.invoke('listForStatements', STUDENT_A, { school_id }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(f.students.findMany).not.toHaveBeenCalled();
      expect(f.students.count).not.toHaveBeenCalled();
    },
  );

  it('lists and counts only the granted school and caps the page at 100', async () => {
    const f = fixture();
    const result = await f.invoke('listForStatements', STUDENT_A, {
      limit: 999,
    });
    expect(result).toMatchObject({
      data: [{ id: STUDENT_A, profiles: { school_id: SCHOOL_A } }],
      meta: { total: 1, limit: 100 },
    });
    expect(f.students.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT_A,
        deleted_at: null,
        organization_id: { in: [SCHOOL_A] },
      }),
    });
    expect(f.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101 }),
    );
    expect(f.labels).not.toHaveBeenCalled();
  });

  it('narrows multiple grants by a school profile id without borrowing the sibling grant', async () => {
    const f = fixture([
      { role: 'finance_preparer' },
      { role: 'finance_preparer', organization_id: SCHOOL_A2 },
    ]);
    const result = await f.invoke('listForStatements', STUDENT_A, {
      school_id: SCHOOL_PROFILE_A,
      limit: 1,
    });
    expect(result).toMatchObject({
      data: [{ id: STUDENT_A }],
      meta: { total: 1, limit: 1 },
    });
  });

  it('retains the granted school on a sibling-only caller and maps a profile-less student', async () => {
    const f = fixture([
      { role: 'finance_preparer', organization_id: SCHOOL_A2 },
    ]);
    const result = await f.invoke('listForStatements');
    expect(result).toMatchObject({
      data: [
        {
          id: STUDENT_A2,
          profiles: { full_name: 'Test Learner', email: '', school_id: null },
        },
      ],
      meta: { total: 1 },
    });
    await expect(f.invoke('statement', STUDENT_A)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each(routes)(
    '%s refuses a forged tenant claim before any student read',
    async (route) => {
      const f = fixture();
      f.req.headers = { 'x-tenant-id': TENANT_B };
      await expect(f.invoke(route)).rejects.toBeInstanceOf(ForbiddenException);
      expect(f.students.findFirst).not.toHaveBeenCalled();
      expect(f.students.findMany).not.toHaveBeenCalled();
    },
  );

  it('never treats an absent or tenant-wide scope as statement authority', async () => {
    const f = fixture();
    for (const organizationScope of [
      undefined,
      { tenantWide: true, organizationIds: [] },
    ]) {
      f.req.organizationScope = organizationScope;
      await expect(
        f.controller.listForStatements(f.req, { limit: 100 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        f.controller.statement(f.req, STUDENT_A),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
    expect(f.students.findFirst).not.toHaveBeenCalled();
    expect(f.students.findMany).not.toHaveBeenCalled();
  });

  it('narrows multiple grants by the requested leaf id and never queries role labels', async () => {
    const f = fixture([
      { role: 'finance_preparer' },
      { role: 'finance_preparer', organization_id: SCHOOL_A2 },
    ]);
    const result = await f.invoke('listForStatements', STUDENT_A, {
      school_id: SCHOOL_A2,
    });
    expect(result).toMatchObject({
      data: [{ id: STUDENT_A2 }],
      meta: { total: 1 },
    });
    expect(f.labels).not.toHaveBeenCalled();
  });
});
