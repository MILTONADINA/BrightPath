import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  MiscBatchOperationsController,
  type BatchOperationsRequest,
} from './misc-batch-operations.controller';
import { MiscBatchOperationsService } from './misc-batch-operations.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

// INV-AUTHZ-054: batch operations are predicated on tenant AND school for list and cancel.

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OP_A = 'a0000000-0000-4000-8000-00000000000a';
const OP_B = 'b0000000-0000-4000-8000-00000000000b';
const OP_C = 'c0000000-0000-4000-8000-00000000000c';
const OP_LEGACY = 'd0000000-0000-4000-8000-00000000000d';

type Row = {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  operation_type: string;
  status: string;
  error_details: string;
};
type Where = {
  id?: string;
  tenant_id?: string;
  organization_id?: string | { in: string[] };
  status?: string | { in: string[] };
  operation_type?: string;
  AND?: Where[];
  OR?: Where[];
};

/** Evaluates the Prisma where shapes the service may emit against in-memory rows. */
function matches(row: Row, w: Where): boolean {
  const one = (
    key: 'id' | 'tenant_id' | 'organization_id' | 'status' | 'operation_type',
  ) => {
    const cond = w[key];
    if (cond === undefined) return true;
    if (typeof cond === 'object') return cond.in.includes(row[key] as string);
    return row[key] === cond;
  };
  return (
    one('id') &&
    one('tenant_id') &&
    one('organization_id') &&
    one('status') &&
    one('operation_type') &&
    (w.AND ?? []).every((x) => matches(row, x)) &&
    (w.OR === undefined || w.OR.some((x) => matches(row, x)))
  );
}

let rows: Row[];
const seed = (): Row[] =>
  [
    [OP_A, T1, A],
    [OP_B, T1, B],
    [OP_C, T2, C],
    [OP_LEGACY, T1, null],
  ].map(([id, tenant_id, organization_id]) => ({
    id: id as string,
    tenant_id: tenant_id as string,
    organization_id: organization_id as string | null,
    operation_type: 'promotion',
    status: 'pending',
    error_details: `names of learners of ${organization_id}`,
  }));

const prismaDouble = {
  batch_operations: {
    findMany: async ({ where }: { where: Where }) =>
      rows.filter((r) => matches(r, where)),
    findFirst: async ({ where }: { where: Where }) =>
      rows.find((r) => matches(r, where)) ?? null,
    updateMany: async ({
      where,
      data,
    }: {
      where: Where;
      data: Partial<Row>;
    }) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
  },
};

const wide: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };
const schoolA: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A],
};
const none: ActorOrganizationScope = { tenantWide: false, organizationIds: [] };
const req = (
  tenant_id: string,
  organizationScope: ActorOrganizationScope,
): BatchOperationsRequest => ({
  user: { sub: 'u', tenant_id },
  organizationScope,
});
const statusOf = (id: string) => rows.find((r) => r.id === id)?.status;

describe('INV-AUTHZ-054 batch operations school scope', () => {
  let controller: MiscBatchOperationsController;
  beforeEach(async () => {
    rows = seed();
    const mod = await Test.createTestingModule({
      controllers: [MiscBatchOperationsController],
      providers: [
        MiscBatchOperationsService,
        { provide: PrismaService, useValue: prismaDouble },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = mod.get(MiscBatchOperationsController);
  });

  it('list: a school-A principal sees only school A runs', async () => {
    const out = await controller.list({}, req(T1, schoolA));
    expect(out.map((r) => r.id)).toEqual([OP_A]);
  });

  it('list: a principal with no school sees nothing', async () => {
    expect(await controller.list({}, req(T1, none))).toEqual([]);
  });

  it('list: a tenant-wide principal sees every school of own tenant, never tenant B', async () => {
    const out = await controller.list({}, req(T1, wide));
    expect(out.map((r) => r.id).sort()).toEqual([OP_A, OP_B, OP_LEGACY].sort());
  });

  it('list: a tenant-B principal never sees tenant A runs', async () => {
    const out = await controller.list({}, req(T2, wide));
    expect(out.map((r) => r.id)).toEqual([OP_C]);
    const scoped = await controller.list({}, req(T2, schoolA));
    expect(scoped).toEqual([]);
  });

  it('cancel: school A cancels its own run', async () => {
    const out = await controller.cancel(OP_A, req(T1, schoolA));
    expect(out).toMatchObject({ id: OP_A, status: 'cancelled' });
    expect(statusOf(OP_A)).toBe('cancelled');
  });

  it.each([
    ['another school of the tenant', OP_B, T1, schoolA],
    [
      'an unfiled legacy run, as a school-scoped caller',
      OP_LEGACY,
      T1,
      schoolA,
    ],
    ['a tenant-B run, as a tenant-A tenant-wide caller', OP_C, T1, wide],
    ['a tenant-A run, as a tenant-B caller', OP_A, T2, wide],
    ['any run, with no school', OP_A, T1, none],
  ])(
    'cancel: %s answers 404 and the run is unchanged',
    async (_n, id, tenant, scope) => {
      await expect(
        controller.cancel(id, req(tenant, scope)),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(statusOf(id)).toBe('pending');
    },
  );

  it('cancel: another school and an unknown id answer in the same shape', async () => {
    const other = await controller
      .cancel(OP_B, req(T1, schoolA))
      .catch((e) => e);
    const unknown = await controller
      .cancel('e0000000-0000-4000-8000-00000000000e', req(T1, schoolA))
      .catch((e) => e);
    expect(other.getStatus()).toBe(404);
    expect(other.getResponse()).toEqual(unknown.getResponse());
  });
});
