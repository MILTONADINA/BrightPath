import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AcademicController } from '../academic.controller';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AcademicYearCreateController } from './academic-year-create.controller';
import {
  ACADEMIC_YEAR_SHARED_REFUSAL,
  ACADEMIC_YEAR_TENANT_SCHOOL_LIMIT,
} from './academic-year-tenant-authority.helper';

// POST /academic/years is admitted by the role-grant store with the calendar
// capability (no user_roles label, CLAUDE.md rule 10), and because a year is
// tenant-shared the granted schools must cover every leaf school of the tenant.

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '33333333-3333-4333-8333-333333333333';
const BODY = {
  name: '2026-2027',
  start_date: '2026-09-01',
  end_date: '2027-07-31',
  status: 'active',
};

function setup(schools: Array<{ id: string }>) {
  const findMany = jest.fn().mockResolvedValue(schools);
  const create = jest.fn().mockResolvedValue({ id: 'year-1' });
  const controller = new AcademicYearCreateController(
    { create } as never,
    { organizations: { findMany } } as never,
  );
  return { controller, findMany, create };
}

const req = (organizationIds: string[]) =>
  ({
    user: { sub: 'actor', tenant_id: TENANT },
    organizationScope: { tenantWide: false, organizationIds },
  }) as never;

async function refusal(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ForbiddenException);
  expect((error as ForbiddenException).getResponse()).toMatchObject({
    code: 'OPERATION.NOT_PERMITTED',
    message: ACADEMIC_YEAR_SHARED_REFUSAL,
  });
}

describe('BP-ACADEMIC-CALENDAR-001 academic year create', () => {
  it('is admitted by the calendar capability guard and reads no role label', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, AcademicYearCreateController),
    ).toBe('academic');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AcademicYearCreateController),
    ).toEqual([SupabaseGuard, SchoolCapabilityGuard]);
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, AcademicYearCreateController),
    ).toEqual(['BP-ACADEMIC-CALENDAR-001']);
    const handler = AcademicYearCreateController.prototype.createYear;
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('years');
    // The role-gated controller no longer serves the same route.
    expect(
      (AcademicController.prototype as unknown as Record<string, unknown>)
        .createYear,
    ).toBeUndefined();
  });

  it('creates the year in the session tenant when the caller holds the only school', async () => {
    const { controller, findMany, create } = setup([{ id: SCHOOL }]);
    await expect(
      controller.createYear(
        { ...BODY, tenant_id: 'forged' } as never,
        req([SCHOOL]),
      ),
    ).resolves.toEqual({ id: 'year-1' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ tenant_id: TENANT, name: '2026-2027' }),
    );
    expect(create.mock.calls[0][0]).not.toHaveProperty('organization_id');
    const where = findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      type: 'school',
      archived_at: null,
    });
    // A NULL is_active school is a live school: it must stay in the check.
    expect(where.OR).toEqual([{ is_active: true }, { is_active: null }]);
    expect(findMany.mock.calls[0][0].take).toBe(
      ACADEMIC_YEAR_TENANT_SCHOOL_LIMIT + 1,
    );
  });

  it('refuses when a sibling school of the tenant is not granted, before any write', async () => {
    const { controller, create } = setup([{ id: SCHOOL }, { id: SIBLING }]);
    await refusal(controller.createYear(BODY as never, req([SCHOOL])));
    expect(create).not.toHaveBeenCalled();
  });

  it('admits a caller granted at every school of a multi-school tenant', async () => {
    const { controller, create } = setup([{ id: SCHOOL }, { id: SIBLING }]);
    await controller.createYear(BODY as never, req([SCHOOL, SIBLING]));
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('refuses a tenant with no live school and a tenant past the bound', async () => {
    const none = setup([]);
    await refusal(none.controller.createYear(BODY as never, req([SCHOOL])));
    const many = Array.from(
      { length: ACADEMIC_YEAR_TENANT_SCHOOL_LIMIT + 1 },
      (_, i) => ({ id: `school-${i}` }),
    );
    const over = setup(many);
    await refusal(
      over.controller.createYear(BODY as never, req(many.map((s) => s.id))),
    );
    expect(none.create).not.toHaveBeenCalled();
    expect(over.create).not.toHaveBeenCalled();
  });

  it('refuses a request without a tenant before reading anything', async () => {
    const { controller, findMany, create } = setup([{ id: SCHOOL }]);
    await expect(
      controller.createYear(
        BODY as never,
        {
          user: { sub: 'actor' },
          organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
        } as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });
});
