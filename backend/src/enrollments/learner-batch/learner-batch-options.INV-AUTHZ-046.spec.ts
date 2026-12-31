import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { validate } from 'class-validator';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
  grantStoreFake,
  seedGrant,
} from '../../auth/role-grants/role-grants.spec-helper';
import { LearnerBatchController } from './learner-batch.controller';
import { LearnerBatchService } from './learner-batch.service';
import { LearnerBatchOptionsQueryDto } from './dto/learner-batch-options.dto';
import { readLearnerBatchOptions } from './learner-batch-options-helper';

function context(req: SchoolCapabilityRequest): ExecutionContext {
  return {
    getHandler: () => LearnerBatchController.prototype.options,
    getClass: () => LearnerBatchController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
}
function fixture(granted = true) {
  const db = grantStoreFake();
  if (granted) seedGrant(db, {});
  const academic_years = {
    findMany: jest.fn().mockResolvedValue([
      {
        id: 'year-a',
        name: 'Year A',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
        is_current: true,
      },
    ]),
  };
  const class_sections = {
    findMany: jest.fn().mockResolvedValue([
      {
        id: 'section-a',
        name: 'A',
        grade_level_id: 'grade-a',
        academic_year_id: 'year-a',
        capacity: 40,
      },
    ]),
  };
  const prisma = Object.assign(db, { academic_years, class_sections });
  const req: SchoolCapabilityRequest = {
    user: { sub: ADMIN, tenant_id: TENANT_A },
  };
  const guard = new SchoolCapabilityGuard(new Reflector(), prisma as never);
  return { prisma, req, guard };
}

it('INV-AUTHZ-046 grant school returns only scoped reference projections with tenant AND school predicates', async () => {
  const { prisma, req, guard } = fixture();
  await expect(guard.canActivate(context(req))).resolves.toBe(true);
  const controller = new LearnerBatchController(
    new LearnerBatchService(prisma as never),
  );
  const result = await controller.options(req as never, {
    organization_id: SCHOOL_A,
  });
  expect(result.academic_years).toEqual([
    {
      id: 'year-a',
      name: 'Year A',
      start_date: '2026-01-01',
      end_date: '2026-12-31',
      is_current: true,
    },
  ]);
  expect(result.class_sections.map((s) => s.id)).toEqual(['section-a']);
  expect(prisma.academic_years.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        tenant_id: TENANT_A,
        classes: { some: { tenant_id: TENANT_A, organization_id: SCHOOL_A } },
      },
      orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
      take: 101,
    }),
  );
  expect(prisma.class_sections.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        tenant_id: TENANT_A,
        classes: { tenant_id: TENANT_A, organization_id: SCHOOL_A },
        is_active: true,
        // FR-016.a: a section derived from a cohort is never offered.
        source_cohort_key: null,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 101,
    }),
  );
});
it('INV-AUTHZ-046 sibling school returns 403 before reference reads', async () => {
  const { prisma, req, guard } = fixture();
  await guard.canActivate(context(req));
  await expect(
    readLearnerBatchOptions(
      prisma as never,
      { tenantId: TENANT_A, actorId: ADMIN },
      { organization_id: SCHOOL_A2 },
    ),
  ).rejects.toBeInstanceOf(ForbiddenException);
  expect(prisma.academic_years.findMany).not.toHaveBeenCalled();
  expect(prisma.class_sections.findMany).not.toHaveBeenCalled();
});
it.each(['no grant', 'role label alone'])(
  'INV-AUTHZ-046 %s returns 403',
  async (mode) => {
    const { prisma, req, guard } = fixture(false);
    const labels = jest
      .fn()
      .mockResolvedValue(
        mode === 'role label alone' ? [{ role: 'admin' }] : [],
      );
    Object.assign(prisma, { user_roles: { findMany: labels } });
    await expect(guard.canActivate(context(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(labels).not.toHaveBeenCalled();
  },
);
it('INV-AUTHZ-046 options query requires a UUID organization_id', async () => {
  expect(await validate(new LearnerBatchOptionsQueryDto())).not.toHaveLength(0);
  expect(
    await validate(
      Object.assign(new LearnerBatchOptionsQueryDto(), {
        organization_id: 'bad',
      }),
    ),
  ).not.toHaveLength(0);
  expect(
    await validate(
      Object.assign(new LearnerBatchOptionsQueryDto(), {
        organization_id: SCHOOL_A,
      }),
    ),
  ).toHaveLength(0);
});
it('INV-AUTHZ-046 reference lists are bounded at 100 even when more choices exist', async () => {
  const { prisma, req, guard } = fixture();
  const rows = Array.from({ length: 101 }, (_, i) => ({
    id: `section-${i}`,
    name: `Section ${i}`,
    grade_level_id: null,
    academic_year_id: null,
    capacity: 40,
  }));
  prisma.class_sections.findMany.mockImplementation(
    ({ take }: { take: number }) => Promise.resolve(rows.slice(0, take)),
  );
  await guard.canActivate(context(req));
  const result = await readLearnerBatchOptions(
    prisma as never,
    { tenantId: TENANT_A, actorId: ADMIN },
    { organization_id: SCHOOL_A },
  );
  expect(result.class_sections).toHaveLength(100);
  expect(result.class_sections_next_cursor).toBe('section-99');
  expect(result.academic_years_truncated).toBe(false);
  expect(prisma.academic_years.findMany.mock.calls[0][0].take).toBe(101);
});
it('INV-AUTHZ-046 academic_year_id narrows class sections to that period, still within the school', async () => {
  const { prisma, req, guard } = fixture();
  await guard.canActivate(context(req));
  const YEAR = '33333333-3333-4333-8333-333333333333';
  await readLearnerBatchOptions(
    prisma as never,
    { tenantId: TENANT_A, actorId: ADMIN },
    { organization_id: SCHOOL_A, academic_year_id: YEAR },
  );
  // Same rule as batch validation: the chosen period OR period-independent.
  expect(prisma.class_sections.findMany.mock.calls[0][0].where).toEqual({
    tenant_id: TENANT_A,
    classes: { tenant_id: TENANT_A, organization_id: SCHOOL_A },
    is_active: true,
    source_cohort_key: null,
    OR: [{ academic_year_id: YEAR }, { academic_year_id: null }],
  });
});
it('INV-AUTHZ-046 sections_after continues after the cursor; the last page has no cursor', async () => {
  const { prisma, req, guard } = fixture();
  await guard.canActivate(context(req));
  const AFTER = '44444444-4444-4444-8444-444444444444';
  const result = await readLearnerBatchOptions(
    prisma as never,
    { tenantId: TENANT_A, actorId: ADMIN },
    { organization_id: SCHOOL_A, sections_after: AFTER },
  );
  const call = prisma.class_sections.findMany.mock.calls[0][0];
  expect(call.cursor).toEqual({ id: AFTER });
  expect(call.skip).toBe(1);
  expect(call.where.classes).toEqual({
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
  });
  expect(result.class_sections_next_cursor).toBeNull();
});
