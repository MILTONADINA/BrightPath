import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { SubjectsController } from './subjects.controller';
import { ListSubjectsQueryDto } from './dto/list-subjects-query.dto';

/**
 * FR-001 / US-24.2 (BP-GLOBAL-AC-003): subject reads are predicated on the
 * tenant AND the caller's school scope in the same query. A school-A caller never
 * reads, counts or fetches school-B subjects; an empty scope matches no school.
 */
const TENANT = 't1';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';

function setup(rows: { id: string }[] = []) {
  const prisma = {
    subjects: {
      findMany: jest.fn().mockResolvedValue(rows),
      count: jest.fn().mockResolvedValue(rows.length),
      groupBy: jest.fn().mockResolvedValue([]),
    },
  };
  // The controller's only dependencies for findAll are prisma and option groups.
  const ctrl = new SubjectsController(prisma as never, {} as never);
  return { prisma, ctrl };
}

const req = (organizationScope: unknown) =>
  ({
    user: { sub: 'u1', tenant_id: TENANT },
    organizationScope,
  }) as never;

describe('FR-001 subject reads are school-scoped in the same query', () => {
  it('FR-001: a school-scoped caller filters rows and category counts to its own schools', async () => {
    const { prisma, ctrl } = setup();
    await ctrl.findAll(
      req({ tenantWide: false, organizationIds: [SCHOOL_A] }),
      {} as ListSubjectsQueryDto,
    );

    const scopeWhere = { organization_id: { in: [SCHOOL_A] } };
    expect(prisma.subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          ...scopeWhere,
          needs_school_assignment: false,
        }),
      }),
    );
    expect(prisma.subjects.count).toHaveBeenCalledWith({
      where: expect.objectContaining(scopeWhere),
    });
    expect(prisma.subjects.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining(scopeWhere),
      }),
    );
  });

  it('FR-001: a sibling school id is never in the predicate of school-A callers', async () => {
    const { prisma, ctrl } = setup();
    await ctrl.findAll(
      req({ tenantWide: false, organizationIds: [SCHOOL_A] }),
      {} as ListSubjectsQueryDto,
    );
    const where = prisma.subjects.findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).not.toContain(SCHOOL_B);
  });

  it('FR-001: a tenant-wide caller reads the tenant without a school filter', async () => {
    const { prisma, ctrl } = setup();
    await ctrl.findAll(
      req({ tenantWide: true, organizationIds: [] }),
      {} as ListSubjectsQueryDto,
    );
    expect(prisma.subjects.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      needs_school_assignment: false,
    });
  });

  it('FR-001: a caller with no resolved school scope matches no school (fail closed, never tenant-wide)', async () => {
    const { prisma, ctrl } = setup();
    await ctrl.findAll(req(undefined), {} as ListSubjectsQueryDto);
    expect(prisma.subjects.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: { in: [] },
      }),
    );
  });

  it('FR-001: a school-scoped page returns only the rows the scoped query yields', async () => {
    const { ctrl } = setup([{ id: '00000000-0000-4000-8000-000000000001' }]);
    const page = await ctrl.findAll(
      req({ tenantWide: false, organizationIds: [SCHOOL_A] }),
      {} as ListSubjectsQueryDto,
    );
    expect(page.data).toEqual([{ id: '00000000-0000-4000-8000-000000000001' }]);
    expect(page.meta.total).toBe(1);
  });

  it('FR-001: a by-id read of a sibling-school subject is a uniform 404 without leaking the row', async () => {
    const prisma = {
      subjects: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const ctrl = new SubjectsController(prisma as never, {} as never);
    await expect(
      ctrl.findOne(
        '00000000-0000-4000-8000-000000000001',
        req({ tenantWide: false, organizationIds: [SCHOOL_A] }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.subjects.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL_A] },
      }),
    );
  });
});
