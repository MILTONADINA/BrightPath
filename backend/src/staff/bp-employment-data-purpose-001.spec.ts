import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import {
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EMPLOYMENT_OPERATION_KEY,
  PARTITION_CAPABILITY,
} from './employment-relationships-capability.guard';
import { STAFF_DATA_PARTITIONS } from '../common/capabilities/employment-relationships.capabilities';

const TENANT = '00000000-0000-4000-8000-000000000001';
const LEAF = '00000000-0000-4000-8000-0000000000aa';
const STAFF = '00000000-0000-4000-8000-000000000010';
const ACTOR = '00000000-0000-4000-8000-000000000020';
const EMP = '00000000-0000-4000-8000-000000000030';
const scope = { tenantWide: false, organizationIds: [LEAF] };

const SENSITIVE_KEYS = [
  'health',
  'accommodation',
  'grievance',
  'conduct',
  'bank_tax',
  'bank_account_number',
  'tax_pin',
  'national_id',
  'safeguarding',
  'salary',
  'compensation',
  'identity',
];

const storedEmployment = {
  id: EMP,
  tenant_id: TENANT,
  organization_id: LEAF,
  staff_id: STAFF,
  status: 'active',
  effective_from: new Date('2027-01-01T00:00:00Z'),
  effective_to: null,
  // A fixture row deliberately carrying every sensitive class.
  health: 'x',
  bank_tax: 'x',
  national_id: 'x',
  salary: 'x',
  safeguarding: 'x',
  grievance: 'x',
};

function partitionTables() {
  return Object.fromEntries(
    STAFF_DATA_PARTITIONS.map((p) => [
      `hr_partition_${p}`,
      { findMany: jest.fn().mockResolvedValue([]) },
    ]),
  ) as Record<string, { findMany: jest.Mock }>;
}

function makePrisma() {
  const tables = partitionTables();
  const prisma = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: LEAF }),
    },
    hr_employments: {
      findFirst: jest.fn().mockResolvedValue(storedEmployment),
      findMany: jest.fn().mockResolvedValue([storedEmployment]),
    },
    hr_staff_assignments: {
      findMany: jest.fn().mockResolvedValue([{ id: 'a1', kind: 'class' }]),
    },
    hr_staff_assignment_endings: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...tables,
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
    fn(prisma),
  );
  return { prisma, tables };
}

const encryption = { decrypt: jest.fn((c: string) => c) };

function contextFor(
  meta: unknown,
  request: Record<string, unknown>,
): ExecutionContext {
  const handler = () => undefined;
  Reflect.defineMetadata(EMPLOYMENT_OPERATION_KEY, meta, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('BP-EMPLOYMENT-DATA-PURPOSE-001 staff data is purpose-partitioned', () => {
  it('list and detail projections carry no sensitive class, even when the row holds one', async () => {
    const { prisma } = makePrisma();
    const service = new EmploymentRelationshipsReadService(
      prisma as never,
      encryption as never,
    );
    const page = await service.list(TENANT, scope, { limit: 10 }, ['admin']);
    const detail = await service.findOne(TENANT, scope, EMP, ['admin']);
    for (const item of [...page.data, detail]) {
      for (const key of SENSITIVE_KEYS) expect(item).not.toHaveProperty(key);
    }
    expect(detail).toHaveProperty('assignments');
    expect(prisma.hr_employments.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: TENANT, organization_id: { in: [LEAF] } },
      take: 11,
    });
  });

  it('a partition read touches exactly one partition table and is audited with its purpose', async () => {
    const { prisma, tables } = makePrisma();
    const service = new EmploymentRelationshipsReadService(
      prisma as never,
      encryption as never,
    );
    await service.readPartition(
      TENANT,
      scope,
      STAFF,
      'contact',
      'Emergency contact check',
      ACTOR,
    );
    expect(tables.hr_partition_contact.findMany).toHaveBeenCalledTimes(1);
    for (const p of STAFF_DATA_PARTITIONS.filter((x) => x !== 'contact')) {
      expect(tables[`hr_partition_${p}`].findMany).not.toHaveBeenCalled();
    }
    expect(
      tables.hr_partition_contact.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: LEAF,
    });
    expect(
      prisma.audit_logs.create.mock.calls[0][0].data.changes,
    ).toMatchObject({
      partition: 'contact',
      purpose: 'Emergency contact check',
    });
  });

  it('denies every partition capability without a stored grant, including to admin-labelled callers', async () => {
    const guard = new EmploymentCapabilityGuard(new Reflector(), {
      access_grants: { findMany: () => Promise.resolve([]) },
    } as never);
    expect(Array.from(STAFF_DATA_PARTITIONS).length).toBeGreaterThan(0);
    for (const partition of STAFF_DATA_PARTITIONS) {
      const ctx = contextFor(
        {
          operation: 'employment.partition.read',
          capability: PARTITION_CAPABILITY,
        },
        {
          user: { sub: TENANT, tenant_id: TENANT },
          authorizedRoles: ['admin', 'owner', 'principal'],
          params: { partition },
        },
      );
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        status: 403,
      });
    }
  });

  it('answers 404 RELEASE.OPERATION.DISABLED for every route of a release-restricted runtime', () => {
    const guard = new EmploymentAdmissionGuard(new Reflector());
    guard.restricted = () => true;
    const ctx = contextFor(
      {
        operation: 'employment.partition.read',
        capability: PARTITION_CAPABILITY,
      },
      {},
    );
    try {
      guard.canActivate(ctx);
      throw new Error('expected refusal');
    } catch (error) {
      expect(error).toMatchObject({ status: 404 });
      expect((error as { getResponse(): unknown }).getResponse()).toMatchObject(
        {
          code: 'RELEASE.OPERATION.DISABLED',
        },
      );
    }
  });
});
