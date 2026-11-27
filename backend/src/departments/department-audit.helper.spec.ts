import {
  DEPARTMENT_AUDIT_ACTION,
  auditedDepartmentWrite,
  bulkCreateDepartmentsAudited,
  deleteDepartmentAudited,
  suppliedFieldNames,
  writeDepartmentAudit,
  writeDepartmentDenialAudit,
} from './department-audit.helper';
import type { DepartmentLeafScope } from './department-scope.helper';

const SCOPE: DepartmentLeafScope = {
  tenantId: 'tenant-a',
  organizationIds: ['leaf-s1'],
  actorUserId: 'actor-1',
};

function makeTx() {
  return {
    audit_logs: {
      create: jest.fn().mockResolvedValue({}),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'school-row-1', organization_id: 'leaf-s1' },
        ]),
    },
    departments: {
      createManyAndReturn: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
}

function prismaWith(tx: ReturnType<typeof makeTx>) {
  return {
    ...tx,
    $transaction: jest.fn((fn: (client: unknown) => unknown) => fn(tx)),
  } as never;
}

describe('department audit helper (Feature 13, BP-AUDIT-WRITE-001)', () => {
  it('writes nothing for an empty fact list', async () => {
    const tx = makeTx();
    await writeDepartmentAudit(tx as never, SCOPE, []);
    expect(tx.audit_logs.createMany).not.toHaveBeenCalled();
    expect(tx.schools.findMany).not.toHaveBeenCalled();
  });

  it('maps the leaf to its school inside the caller tenant and records ids and field names only', async () => {
    const tx = makeTx();
    await writeDepartmentAudit(tx as never, SCOPE, [
      {
        action: DEPARTMENT_AUDIT_ACTION.updated,
        departmentId: 'dept-1',
        organizationId: 'leaf-s1',
        changedFields: ['name', 'budget_allocated'],
      },
      {
        action: DEPARTMENT_AUDIT_ACTION.deleted,
        departmentId: 'dept-2',
        organizationId: null,
      },
    ]);
    expect(tx.schools.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-a', organization_id: { in: ['leaf-s1'] } },
        take: 1,
      }),
    );
    const { data } = tx.audit_logs.createMany.mock.calls[0][0];
    expect(data[0]).toEqual({
      tenant_id: 'tenant-a',
      user_id: 'actor-1',
      action: 'department.updated',
      resource_type: 'department',
      resource_id: 'dept-1',
      school_id: 'school-row-1',
      changes: {
        organization_id: 'leaf-s1',
        changed_fields: ['name', 'budget_allocated'],
      },
      status: 'success',
    });
    expect(data[1]).toMatchObject({
      action: 'department.deleted',
      school_id: null,
      changes: { organization_id: null },
    });
  });

  it('runs the write and its fact in one transaction; a failed fact fails the write', async () => {
    const tx = makeTx();
    const prisma = prismaWith(tx);
    const write = jest
      .fn()
      .mockResolvedValue({ id: 'dept-1', organization_id: 'leaf-s1' });
    const row = await auditedDepartmentWrite(
      prisma,
      SCOPE,
      DEPARTMENT_AUDIT_ACTION.created,
      write,
    );
    expect(row.id).toBe('dept-1');
    expect(write).toHaveBeenCalledWith(tx);
    expect(tx.audit_logs.createMany.mock.calls[0][0].data[0].action).toBe(
      'department.created',
    );

    tx.audit_logs.createMany.mockRejectedValueOnce(new Error('audit down'));
    await expect(
      auditedDepartmentWrite(
        prisma,
        SCOPE,
        DEPARTMENT_AUDIT_ACTION.created,
        write,
      ),
    ).rejects.toThrow('audit down');
  });

  it('writes one department.created fact per row really inserted by a bulk create', async () => {
    const tx = makeTx();
    tx.departments.createManyAndReturn.mockResolvedValue([
      { id: 'd-1', organization_id: 'leaf-s1' },
    ]);
    const count = await bulkCreateDepartmentsAudited(prismaWith(tx), SCOPE, [
      { tenant_id: 'tenant-a', name: 'Science', organization_id: 'leaf-s1' },
      { tenant_id: 'tenant-a', name: 'Science', organization_id: 'leaf-s1' },
    ]);
    expect(count).toBe(1);
    expect(tx.departments.createManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        skipDuplicates: true,
        select: { id: true, organization_id: true },
      }),
    );
    const { data } = tx.audit_logs.createMany.mock.calls[0][0];
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({
      action: 'department.created',
      resource_id: 'd-1',
    });
  });

  it('writes department.deleted only when a scoped row was really removed', async () => {
    const tx = makeTx();
    tx.departments.findFirst.mockResolvedValue({ organization_id: 'leaf-s1' });
    tx.departments.deleteMany.mockResolvedValue({ count: 1 });
    await deleteDepartmentAudited(tx as never, 'dept-1', SCOPE);
    expect(tx.departments.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'dept-1',
        tenant_id: 'tenant-a',
        organization_id: { in: ['leaf-s1'] },
      },
    });
    expect(tx.audit_logs.createMany.mock.calls[0][0].data[0]).toMatchObject({
      action: 'department.deleted',
      resource_id: 'dept-1',
    });

    const missing = makeTx();
    missing.departments.findFirst.mockResolvedValue(null);
    missing.departments.deleteMany.mockResolvedValue({ count: 0 });
    await deleteDepartmentAudited(missing as never, 'dept-9', SCOPE);
    expect(missing.audit_logs.createMany).not.toHaveBeenCalled();
  });

  it('lists supplied field names sorted, never values', () => {
    expect(
      suppliedFieldNames({
        name: 'Health',
        code: undefined,
        budget_allocated: 5,
      }),
    ).toEqual(['budget_allocated', 'name']);
  });

  it('records a denial by operation and reason only, and never turns a failed audit into an allow', async () => {
    const prisma = { audit_logs: { create: jest.fn().mockResolvedValue({}) } };
    await writeDepartmentDenialAudit(prisma as never, {
      tenantId: 'tenant-a',
      actorUserId: 'actor-1',
      operationId: 'department.read',
      reason: 'CAPABILITY_MISSING',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'department.access.denied',
        resource_id: null,
        changes: { operation: 'department.read', reason: 'CAPABILITY_MISSING' },
        status: 'denied',
      }),
    });

    // Without a verified tenant nothing is written.
    prisma.audit_logs.create.mockClear();
    await writeDepartmentDenialAudit(prisma as never, {
      operationId: 'department.read',
      reason: 'RELEASE_OPERATION_DISABLED',
    });
    await writeDepartmentDenialAudit(undefined, {
      tenantId: 'tenant-a',
      operationId: 'department.read',
      reason: 'RELEASE_OPERATION_DISABLED',
    });
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();

    prisma.audit_logs.create.mockRejectedValueOnce(new Error('db down'));
    await expect(
      writeDepartmentDenialAudit(prisma as never, {
        tenantId: 'tenant-a',
        operationId: 'department.delete',
        reason: 'CAPABILITY_MISSING',
      }),
    ).resolves.toBeUndefined();
  });
});
