import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AcademicGradeLevelCreateController } from './academic-grade-level-create.controller';
import { GRADE_LEVEL_SHARED_REFUSAL } from './academic-grade-level-create.helper';

// POST /academic/grade-levels is admitted by the role-grant store with the
// level capability (no user_roles label, CLAUDE.md rule 10). A published cohort
// needs an active grade level of its school, so a first school needs this.

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '33333333-3333-4333-8333-333333333333';
const BODY = {
  name: 'Grade 7',
  code: 'G7',
  level: 7,
  education_level: 'primary',
};

function setup(
  leaf: Record<string, unknown> | null = {
    id: SCHOOL,
    type: 'school',
    is_active: true,
    archived_at: null,
  },
  schools: Array<{ id: string }> = [{ id: SCHOOL }],
) {
  const findFirst = jest.fn().mockResolvedValue(leaf);
  const findMany = jest.fn().mockResolvedValue(schools);
  const create = jest.fn().mockResolvedValue({ id: 'gl-1' });
  const controller = new AcademicGradeLevelCreateController({
    organizations: { findFirst, findMany },
    grade_levels: { create },
  } as never);
  return { controller, findFirst, findMany, create };
}

const req = (organizationIds: string[]) =>
  ({
    user: { sub: 'actor', tenant_id: TENANT },
    organizationScope: { tenantWide: false, organizationIds },
  }) as never;

async function refused(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ForbiddenException);
  return error as ForbiddenException;
}

describe('BP-ACADEMIC-LEVEL-001 grade level create', () => {
  it('is admitted by the level capability guard and reads no role label', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, AcademicGradeLevelCreateController),
    ).toBe('academic');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AcademicGradeLevelCreateController),
    ).toEqual([SupabaseGuard, SchoolCapabilityGuard]);
    expect(
      Reflect.getMetadata(
        SCHOOL_CAPABILITY_KEY,
        AcademicGradeLevelCreateController,
      ),
    ).toEqual(['BP-ACADEMIC-LEVEL-001']);
    const handler =
      AcademicGradeLevelCreateController.prototype.createGradeLevel;
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('grade-levels');
    expect(
      (
        AcademicGradeLevelsController.prototype as unknown as Record<
          string,
          unknown
        >
      ).createGradeLevel,
    ).toBeUndefined();
  });

  it('creates a level at a granted leaf school in the session tenant, writing only DTO fields', async () => {
    const { controller, findFirst, create } = setup();
    await expect(
      controller.createGradeLevel(
        { ...BODY, organization_id: SCHOOL, tenant_id: 'forged' } as never,
        req([SCHOOL]),
      ),
    ).resolves.toEqual({ id: 'gl-1' });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: SCHOOL, tenant_id: TENANT } }),
    );
    expect(create).toHaveBeenCalledWith({
      data: { tenant_id: TENANT, organization_id: SCHOOL, ...BODY },
    });
  });

  it('refuses a named school outside the granted schools, before any read or write', async () => {
    const { controller, findFirst, create } = setup();
    const error = await refused(
      controller.createGradeLevel(
        { ...BODY, organization_id: SIBLING } as never,
        req([SCHOOL]),
      ),
    );
    expect(error.getResponse()).toMatchObject({
      code: 'OPERATION.NOT_PERMITTED',
    });
    expect(findFirst).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a granted school that is not an active leaf school', async () => {
    for (const leaf of [
      null,
      { id: SCHOOL, type: 'group', is_active: true, archived_at: null },
      { id: SCHOOL, type: 'school', is_active: false, archived_at: null },
      { id: SCHOOL, type: 'school', is_active: true, archived_at: new Date() },
    ]) {
      const { controller, create } = setup(leaf);
      await expect(
        controller.createGradeLevel(
          { ...BODY, organization_id: SCHOOL } as never,
          req([SCHOOL]),
        ),
      ).rejects.toBeDefined();
      expect(create).not.toHaveBeenCalled();
    }
  });

  it('creates a tenant-wide level only when the granted schools cover every school', async () => {
    const sole = setup(undefined, [{ id: SCHOOL }]);
    await sole.controller.createGradeLevel(BODY as never, req([SCHOOL]));
    expect(sole.create).toHaveBeenCalledWith({
      data: { tenant_id: TENANT, organization_id: null, ...BODY },
    });

    const group = setup(undefined, [{ id: SCHOOL }, { id: SIBLING }]);
    const error = await refused(
      group.controller.createGradeLevel(BODY as never, req([SCHOOL])),
    );
    expect(error.getResponse()).toMatchObject({
      code: 'OPERATION.NOT_PERMITTED',
      message: GRADE_LEVEL_SHARED_REFUSAL,
    });
    expect(group.create).not.toHaveBeenCalled();
  });

  it('passes is_active through only when supplied', async () => {
    const { controller, create } = setup();
    await controller.createGradeLevel(
      { ...BODY, organization_id: SCHOOL, is_active: false } as never,
      req([SCHOOL]),
    );
    expect(create.mock.calls[0][0].data.is_active).toBe(false);
  });
});
