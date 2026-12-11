import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ClassCreateController } from './class-create.controller';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';

// POST /classes is admitted by the role-grant store with the class-group
// capability (no user_roles label, CLAUDE.md rule 10). The class it writes is
// the record attendance, timetable and report cards read, so a first school's
// administrator must be able to create one through it.

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '33333333-3333-4333-8333-333333333333';
const BODY = {
  name: 'Smoke S9',
  organization_id: SCHOOL,
  academic_year_id: '44444444-4444-4444-8444-444444444444',
  grade_level_id: '55555555-5555-4555-8555-555555555555',
};

const req = (organizationIds: string[], tenant_id = TENANT) =>
  ({
    user: { sub: 'actor', tenant_id },
    organizationScope: { tenantWide: false, organizationIds },
  }) as never;

function realService() {
  const tx = {
    classes: {
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'class-1',
        ...data,
      })),
    },
    class_sections: { create: jest.fn().mockResolvedValue({ id: 'sec-1' }) },
  };
  const found = { findFirst: jest.fn().mockResolvedValue({ id: 'row' }) };
  const prisma = {
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
    staff: found,
    academic_years: found,
    grade_levels: found,
    organizations: found,
  };
  return { service: new ClassesService(prisma as never), tx };
}

describe('BP-ACADEMIC-COHORT-001 class create', () => {
  it('is admitted by the class-group capability guard and reads no role label', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, ClassCreateController)).toEqual(
      [SupabaseGuard, SchoolCapabilityGuard],
    );
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, ClassCreateController),
    ).toEqual(['BP-ACADEMIC-COHORT-001']);
    expect(
      Reflect.getMetadata(ROLES_KEY, ClassCreateController.prototype.create),
    ).toBeUndefined();
    expect(Reflect.getMetadata(PATH_METADATA, ClassCreateController)).toBe(
      'classes',
    );
  });

  it('keeps the released operationId and leaves no role-gated POST /classes', () => {
    expect(
      Reflect.getMetadata(
        'swagger/apiOperation',
        ClassCreateController.prototype.create,
      ),
    ).toMatchObject({ operationId: 'ClassesController_create' });
    expect(
      (ClassesController.prototype as unknown as Record<string, unknown>)
        .create,
    ).toBeUndefined();
  });

  it('creates the class in the session tenant, never a body tenant, inside the granted schools', async () => {
    const { service, tx } = realService();
    const result = await new ClassCreateController(service).create(
      req([SCHOOL]),
      { ...BODY, tenant_id: 'body-tenant' } as never,
    );
    expect(tx.classes.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      }),
    });
    expect(result).toMatchObject({ id: 'class-1', default_section_id: 'sec-1' });
  });

  it('refuses a class at a school the grants do not cover, writing nothing', async () => {
    const { service, tx } = realService();
    await expect(
      new ClassCreateController(service).create(req([SIBLING]), BODY as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.classes.create).not.toHaveBeenCalled();
    expect(tx.class_sections.create).not.toHaveBeenCalled();
  });

  it('refuses when the request carries no granted school, writing nothing', async () => {
    const { service, tx } = realService();
    await expect(
      new ClassCreateController(service).create(
        { user: { sub: 'actor', tenant_id: TENANT } } as never,
        BODY as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.classes.create).not.toHaveBeenCalled();
  });

  it('returns the default section id the enrolment needs', async () => {
    const { service, tx } = realService();
    const result = await service.create({ ...BODY, tenant_id: TENANT } as never, {
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
    expect(tx.class_sections.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ class_id: 'class-1', tenant_id: TENANT }),
    });
    expect(result.default_section_id).toBe('sec-1');
  });
});
