/**
 * Feature 30 FR-073: department grants are the stored named school grants,
 * proven on the department create route of the module.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { DepartmentsModule } from './departments.module';

jest.mock('../auth/role-grants/school-capability.catalogue', () => {
  const listed = {
    'department.manage': { spec: 'test', mfa: 'NONE' },
    'department.read': { spec: 'test', mfa: 'NONE' },
  };
  return {
    SCHOOL_CAPABILITIES: listed,
    isSchoolCapability: (id: string) =>
      Object.prototype.hasOwnProperty.call(listed, id),
  };
});
jest.setTimeout(300_000);

const CAPABILITY = 'department.manage';

describe('FR-073 department grant binding', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = grantWorld();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const create = async (user = {}) => {
    app = await moduleOver(world, [DepartmentsModule], user);
    const response = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post('/departments')
      .send({ name: 'Science', school_id: SCHOOL });
    return response.status;
  };

  it('a stored named grant creates the department in that school', async () => {
    // The holder has grant rows only: no role label row is seeded.
    world.rows('user_roles').length = 0;
    world.named(CAPABILITY);
    await expect(create()).resolves.toBe(201);
    expect(world.rows('departments')).toEqual([
      expect.objectContaining({ organization_id: SCHOOL, name: 'Science' }),
    ]);
  });

  it.each(refusals(CAPABILITY))('%s is refused', async (_case, arrange) => {
    arrange(world);
    // A sibling-school grant gives a scope that does not hold this school.
    expect([403, 404]).toContain(await create());
    expect(world.rows('departments')).toEqual([]);
  });

  it('an impersonated request is refused', async () => {
    world.named(CAPABILITY);
    await expect(create({ actorSub: 'someone-else' })).resolves.toBe(403);
    expect(world.rows('departments')).toEqual([]);
  });
});

const DEPARTMENT = '4abcdef0-0000-4000-8000-00000000000a';
const OWN_STAFF = '50000000-0000-4000-8000-000000000001';
const SIBLING_STAFF = '50000000-0000-4000-8000-000000000002';

/** AS-SC9: the binding opens these routes; nothing of a sibling school. */
describe('FR-073 department routes stay inside the granted school', () => {
  let app: INestApplication;
  let world: GrantWorld;

  const staff = (id: string, organization_id: string) => ({
    id,
    tenant_id: TENANT,
    organization_id,
    department: DEPARTMENT,
    deleted_at: null,
  });
  const gradeAt = (
    organization_id: string | null,
    percentage: number,
    classAt = organization_id ?? SCHOOL,
  ) => ({
    class_sections: { classes: { organization_id: classAt }, programs: null },
    tenant_id: TENANT,
    organization_id,
    deleted_at: null,
    verified_at: null,
    marks_obtained: percentage,
    max_marks: 100,
    percentage,
    subjects: { tenant_id: TENANT, department_id: DEPARTMENT },
  });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(async () => {
    const own = staff(OWN_STAFF, SCHOOL);
    const sibling = staff(SIBLING_STAFF, SIBLING);
    world = grantWorld({
      departments: [
        {
          id: DEPARTMENT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          name: 'Science',
          head_of_department_id: null,
        },
      ],
      staff: [own, sibling],
      staff_departments: [own, sibling].map((person) => ({
        tenant_id: TENANT,
        department_id: DEPARTMENT,
        left_at: null,
        staff: person,
      })),
      grades: [gradeAt(SCHOOL, 80), gradeAt(SIBLING, 10)],
      hod_assignments: [],
      department_delegations: [],
      assessments: [SCHOOL, SIBLING].map((organization_id) => ({
        tenant_id: TENANT,
        organization_id,
        is_published: true,
        subjects: { tenant_id: TENANT, department_id: DEPARTMENT },
      })),
    });
    world.named('department.manage');
    world.named('department.read');
    app = await moduleOver(world, [DepartmentsModule]);
  });
  afterEach(async () => app.close());
  afterAll(() => jest.restoreAllMocks());

  const http = () =>
    request(app.getHttpServer() as Parameters<typeof request>[0]);
  const headed = (head_of_department_id: string, name = 'Arts') => ({
    name,
    school_id: SCHOOL,
    head_of_department_id,
  });

  it('a staff member of the school may head its new department', async () => {
    await http().post('/departments').send(headed(OWN_STAFF)).expect(201);
    expect(world.rows('departments')).toHaveLength(2);
  });

  it('a sibling-school head is refused on create', async () => {
    await http().post('/departments').send(headed(SIBLING_STAFF)).expect(404);
    expect(world.rows('departments')).toHaveLength(1);
  });

  it('one sibling-school head refuses the whole bulk create', async () => {
    await http()
      .post('/departments/bulk')
      .send({
        departments: [headed(OWN_STAFF), headed(SIBLING_STAFF, 'Music')],
      })
      .expect(404);
    expect(world.rows('departments')).toHaveLength(1);
  });

  it('a staff member of the school may become head on update', async () => {
    await http()
      .patch(`/departments/${DEPARTMENT}`)
      .send({ head_of_department_id: OWN_STAFF })
      .expect(200);
    expect(world.rows('departments')[0].head_of_department_id).toBe(OWN_STAFF);
  });

  it('a sibling-school head is refused on update', async () => {
    await http()
      .patch(`/departments/${DEPARTMENT}`)
      .send({ head_of_department_id: SIBLING_STAFF })
      .expect(404);
    expect(world.rows('departments')[0].head_of_department_id).toBeNull();
  });

  describe('moving a department to another school', () => {
    beforeEach(() => {
      // The caller manages departments at both schools.
      world.grant({ role: 'teacher', organization_id: SIBLING });
      world.named('department.manage', { organization_id: SIBLING });
      world.rows('staff_departments').length = 0;
      world.rows('staff')[0].department = null;
      world.rows('staff')[1].department = null;
      world.rows('grades').length = 0;
      world.rows('assessments').length = 0;
    });
    const move = (id = DEPARTMENT) =>
      http().patch(`/departments/${id}`).send({ school_id: SIBLING });
    /** The path as a client may write it: an id is one id in either case. */
    const forms = [DEPARTMENT, DEPARTMENT.toUpperCase()];
    const stays = () =>
      expect(world.rows('departments')[0].organization_id).toBe(SCHOOL);

    const marked = (organization_id: string | null, row: object = {}) => ({
      tenant_id: TENANT,
      organization_id,
      deleted_at: null,
      subjects: { tenant_id: TENANT, department_id: DEPARTMENT },
      ...row,
    });

    it.each([
      ['a grade of the old school', 'grades', SCHOOL],
      ['a grade written with no school', 'grades', null],
      ['an assessment of the old school', 'assessments', SCHOOL],
      ['an assessment written with no school', 'assessments', null],
    ])('is refused while %s hangs under it', async (_what, table, school) => {
      world.rows(table).push(marked(school));
      for (const id of forms) await move(id).expect(409);
      stays();
    });

    it('moves with marks of the new school and deleted marks', async () => {
      world.rows('grades').push(marked(SIBLING));
      world.rows('grades').push(marked(SCHOOL, { deleted_at: new Date() }));
      world.rows('assessments').push(marked(SIBLING));
      await move().expect(200);
    });

    it('is refused while a staff record names it by name', async () => {
      world.rows('staff')[0].department = 'Science';
      for (const id of forms) {
        await move(id)
          .send({ school_id: SIBLING, name: 'Physics' })
          .expect(409);
      }
      stays();
    });

    it('moves a department that carries nothing of another school', async () => {
      await move().expect(200);
      expect(world.rows('departments')[0].organization_id).toBe(SIBLING);
    });

    it.each([
      [
        'its head',
        () =>
          Object.assign(world.rows('departments')[0], {
            head_of_department_id: OWN_STAFF,
          }),
      ],
      [
        'a member',
        () =>
          world.rows('staff_departments').push({
            tenant_id: TENANT,
            department_id: DEPARTMENT,
            left_at: null,
            staff: world.rows('staff')[0],
          }),
      ],
      [
        'a staff record naming it in capitals',
        () => (world.rows('staff')[0].department = DEPARTMENT.toUpperCase()),
      ],
      [
        'a staff record naming it',
        () => (world.rows('staff')[0].department = DEPARTMENT),
      ],
      [
        'a head assignment',
        () =>
          world.rows('hod_assignments').push({
            tenant_id: TENANT,
            department_id: DEPARTMENT,
            user_id: 'someone-at-the-first-school',
          }),
      ],
      [
        'a delegation',
        () =>
          world.rows('department_delegations').push({
            tenant_id: TENANT,
            department_id: DEPARTMENT,
            delegator_id: 'someone-at-the-first-school',
            delegate_id: 'another',
          }),
      ],
    ])('is refused while %s is of the old school', async (_what, attach) => {
      attach();
      for (const id of forms) await move(id).expect(409);
      stays();
    });
  });

  it('statistics count the school only', async () => {
    const response = await http()
      .get(`/departments/${DEPARTMENT}/stats`)
      .expect(200);
    // One membership row and one legacy row for the school's one staff member.
    expect(response.body).toMatchObject({
      staffCount: 2,
      activeAssessments: 1,
      pendingGrades: 1,
      passRate: 100,
    });
  });

  it('statistics still count rows written with no school', async () => {
    // A mark with no school counts by the school of its class, and only there.
    world.rows('grades').push(gradeAt(null, 80), gradeAt(null, 80, SIBLING));
    const response = await http()
      .get(`/departments/${DEPARTMENT}/stats`)
      .expect(200);
    expect(response.body).toMatchObject({ pendingGrades: 2 });
  });

  it('the detail read asks for staff of the granted school only', async () => {
    const read = jest.spyOn(
      world.db.departments as { findFirst: (query: unknown) => unknown },
      'findFirst',
    );
    await http().get(`/departments/${DEPARTMENT}`).expect(200);
    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          staff_departments: expect.objectContaining({
            where: {
              tenant_id: TENANT,
              staff: {
                is: { deleted_at: null, organization_id: { in: [SCHOOL] } },
              },
            },
          }) as object,
        },
      }),
    );
  });
});
