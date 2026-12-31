/**
 * Feature 31 FR-001 (PROVISIONAL, BM-066): a teaching assignment may name a
 * person who holds a live staff role grant at the school and has no staff row;
 * once that grant ends the assignment is stale and authorizes nothing.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hasLiveDefinableAssignment } from '../academic/assessment-definer-assignment.helper';
import { listSchoolAssignments } from '../academic/assessment-assignments-school.helper';
import { assertLiveAssignment } from '../academic-publication/grade-target.helper';
import { listLiveQuizAssignments } from '../assessments/lms-quiz-journey-publish.helper';
import { resolveGrantedAttendanceCohort } from '../attendance/attendance-grant-cohort.helper';
import { getScopedClassSubjects } from '../classes/class-scoped-read.helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { TimetableModule } from './timetable.module';

jest.setTimeout(300_000);

const ASSIGNEE = '60000000-0000-4000-8000-000000000001';
const CLASS = '60000000-0000-4000-8000-000000000002';
const SECTION = '60000000-0000-4000-8000-000000000003';
const SUBJECT = '60000000-0000-4000-8000-000000000004';
const PAST = new Date('2020-01-01T00:00:00Z');

describe('FR-001 a teaching assignment names a staff-grant holder', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;
  let teacherGrant: Row;

  /** The assignee's school role at `organizationId`, with no staff row. */
  const teaches = (organizationId: string, overrides: Row = {}) =>
    world.grant({
      principal_id: ASSIGNEE,
      organization_id: organizationId,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
      ...overrides,
    });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    const section = {
      id: SECTION,
      tenant_id: TENANT,
      class_id: CLASS,
      name: 'A',
      class_teacher_id: null,
      classes: { organization_id: SCHOOL, class_teacher_id: null },
      programs: null,
    };
    world = grantWorld({
      classes: [
        {
          id: CLASS,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          class_teacher_id: null,
        },
      ],
      class_sections: [section],
      subjects: [{ id: SUBJECT, tenant_id: TENANT, organization_id: SCHOOL }],
      class_subjects: [],
    });
    // The store's upsert: the double has none.
    Object.assign(world.db.class_subjects as object, {
      upsert: ({ create, update }: { create: Row; update: Row }) => {
        const held = world.rows('class_subjects')[0];
        if (held) return Promise.resolve(Object.assign(held, update));
        world.rows('class_subjects').push({ ...create });
        return Promise.resolve(create);
      },
    });
    world.rows('profiles').push({
      id: ASSIGNEE,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    // The caller is the school's administrator.
    world.grant({
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const assign = async (userId = ASSIGNEE) => {
    app = await moduleOver(world, [TimetableModule]);
    const response = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post('/timetables/assign-teacher')
      .send({ userId, classId: SECTION, subjectId: SUBJECT });
    return response.status;
  };

  // The store joins the section to its assignment row.
  const joined = () =>
    world.rows('class_subjects').forEach((row) => {
      row.class_sections = world.rows('class_sections')[0];
      row.effective_to = null;
    });

  /** The grade draft's assignment check for the class and subject. */
  const mayDraft = () => {
    joined();
    return assertLiveAssignment(
      world.db as unknown as PrismaService,
      { tenantId: TENANT, organizationId: SCHOOL, actorId: ASSIGNEE } as never,
      { classReferenceId: SECTION, subjectId: SUBJECT } as never,
    );
  };

  /** The attendance commit guard's assignment check for the class. */
  const mayTake = () => {
    joined();
    return resolveGrantedAttendanceCohort(
      world.db as unknown as PrismaService,
      ASSIGNEE,
      TENANT,
      CLASS,
      [{ organizationId: SCHOOL, role: 'teacher' } as never],
    );
  };

  it('assigns a staff-grant holder with no staff row, who may then take the class', async () => {
    teacherGrant = teaches(SCHOOL);
    await expect(assign()).resolves.toBe(201);
    expect(world.rows('class_subjects')).toEqual([
      expect.objectContaining({ teacher_id: ASSIGNEE }),
    ]);
    await expect(mayTake()).resolves.toBe(SCHOOL);
    await expect(mayDraft()).resolves.toBeUndefined();
  });

  it('refuses the same person once the grant is revoked', async () => {
    teacherGrant = teaches(SCHOOL);
    await expect(assign()).resolves.toBe(201);
    world.revoke(teacherGrant);
    await expect(mayTake()).rejects.toThrow(
      'You can only take attendance for a class you are assigned to',
    );
    await expect(mayDraft()).rejects.toThrow(
      'You have no current assignment for this class and subject',
    );
  });

  it('a later staff row at a sibling school does not keep a revoked assignment live', async () => {
    teacherGrant = teaches(SCHOOL);
    await expect(assign()).resolves.toBe(201);
    world.rows('staff').push({
      id: 'hired-at-sibling',
      tenant_id: TENANT,
      organization_id: SIBLING,
      user_id: ASSIGNEE,
      profile_id: null,
      employment_status: 'active',
      deleted_at: null,
    });
    // Still live here while the grant here is live.
    await expect(mayTake()).resolves.toBe(SCHOOL);
    world.revoke(teacherGrant);
    await expect(mayTake()).rejects.toThrow(
      'You can only take attendance for a class you are assigned to',
    );
    await expect(mayDraft()).rejects.toThrow(
      'You have no current assignment for this class and subject',
    );
  });

  it('no reader names a revoked assignee as teaching the class', async () => {
    teacherGrant = teaches(SCHOOL);
    await expect(assign()).resolves.toBe(201);
    const db = world.db as unknown as PrismaService;
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    world.rows('terms').push({
      id: 'term-1',
      tenant_id: TENANT,
      academic_year_id: 'year-1',
      name: 'Term 1',
    });
    Object.assign(world.rows('class_sections')[0], {
      is_active: true,
      classes: {
        id: CLASS,
        name: 'Form 1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        academic_year_id: 'year-1',
      },
    });
    Object.assign(world.rows('class_subjects')[0], {
      subjects: { name: 'Mathematics' },
      users: { first_name: 'A', last_name: 'Teacher' },
    });
    joined();
    const answers = async () => [
      await hasLiveDefinableAssignment(
        db,
        TENANT,
        CLASS,
        SUBJECT,
        SCHOOL,
        'term-1',
      ),
      (
        await listSchoolAssignments(
          db,
          { organization_id: SCHOOL },
          scope,
          TENANT,
        )
      ).items.map((item) => item.holder_actor_id),
      (await getScopedClassSubjects(db, SECTION, TENANT, scope)).map(
        (row) => row.teacher_id,
      ),
      (
        await listLiveQuizAssignments(
          world.db as never,
          TENANT,
          SCHOOL,
          ASSIGNEE,
          new Date(),
        )
      ).length,
    ];

    // Employed at a sibling school as well: that keeps nothing alive here.
    world.rows('staff').push({
      id: 'hired-at-sibling',
      tenant_id: TENANT,
      organization_id: SIBLING,
      user_id: ASSIGNEE,
      profile_id: null,
      employment_status: 'active',
      deleted_at: null,
    });
    await expect(answers()).resolves.toEqual([true, [ASSIGNEE], [ASSIGNEE], 1]);
    world.revoke(teacherGrant);
    await expect(answers()).resolves.toEqual([false, [], [null], 0]);
  });

  describe('an administrator of two schools', () => {
    beforeEach(() => {
      world.grant({
        role: 'school_administrator',
        organization_id: SIBLING,
        operations: [...ROLE_CAPABILITIES.school_administrator],
      });
      world.rows('staff').push({
        id: 'sibling-member',
        tenant_id: TENANT,
        organization_id: SIBLING,
        user_id: ASSIGNEE,
        profile_id: null,
        employment_status: 'active',
        deleted_at: null,
      });
    });

    it('cannot name a staff member of the other school for a section here', async () => {
      await expect(assign()).resolves.toBe(404);
      expect(world.rows('class_subjects')).toEqual([]);
    });

    it('can name them once they hold a live staff grant here', async () => {
      teaches(SCHOOL);
      await expect(assign()).resolves.toBe(201);
      await expect(mayTake()).resolves.toBe(SCHOOL);
    });
  });

  it('moves the subject to another person after the grant is gone', async () => {
    teacherGrant = teaches(SCHOOL);
    await expect(assign()).resolves.toBe(201);
    world.revoke(teacherGrant);
    await app?.close();
    world.rows('staff').push({
      id: 'staff-row',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: PERSON,
      employment_status: 'active',
      deleted_at: null,
    });
    await expect(assign(PERSON)).resolves.toBe(201);
    expect(world.rows('class_subjects')).toEqual([
      expect.objectContaining({ teacher_id: PERSON }),
    ]);
  });

  it.each([
    ['a grant at a sibling school', () => teaches(SIBLING)],
    [
      'a grant of another tenant',
      () => teaches(SCHOOL, { tenant_id: OTHER_TENANT }),
    ],
    ['an ended grant', () => teaches(SCHOOL, { effective_to: PAST })],
    ['a revoked grant', () => world.revoke(teaches(SCHOOL))],
    ['a guardian grant only', () => teaches(SCHOOL, { role: 'guardian' })],
    ['no grant', () => undefined],
  ])('refuses %s', async (_case, arrange) => {
    arrange();
    await expect(assign()).resolves.toBe(404);
    expect(world.rows('class_subjects')).toEqual([]);
  });
});
