/**
 * Feature 31 FR-001 (PROVISIONAL): the list of people who may be assigned at a
 * class section's school is the write's own rule, behind the write's own guard.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import request from 'supertest';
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
import { applyCallerCursorScope } from '../common/keyset-cursor-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { AssignableTeacherQueryDto } from './dto/assignable-teachers.dto';
import { TimetableOptionsService } from './timetable-options.service';
import { TimetableModule } from './timetable.module';

jest.setTimeout(300_000);

const uuid = (tail: number) =>
  `80000000-0000-4000-8000-${String(tail).padStart(12, '0')}`;
const SECTION = uuid(1);
const SIBLING_SECTION = uuid(2);
const SUBJECT = uuid(3);
const GRANT_ONLY = uuid(11);
const STAFF_MEMBER = uuid(12);
const SUSPENDED = uuid(13);
const ELSEWHERE = uuid(14);
const FOREIGN = uuid(15);

interface Candidate {
  user_id: string;
  staff_id: string | null;
  display_name: string;
}
interface Page {
  pagination: string;
  data: Candidate[];
  meta: { total: number; hasMore: boolean; nextCursor: string | null };
}

describe('FR-001 the people who may be assigned at a school', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  const person = (id: string, name: string) =>
    world.rows('profiles').push({
      id,
      tenant_id: TENANT,
      full_name: name,
      status: 'active',
      archived_at: null,
    });
  const employed = (userId: string, overrides: Row = {}) => {
    const row: Row = {
      id: `staff-${userId}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: userId,
      profile_id: null,
      deleted_at: null,
      employment_status: 'active',
      termination_date: null,
      resignation_date: null,
      contract_end_date: null,
      ...overrides,
    };
    world.rows('staff').push(row);
    return row;
  };
  const teacherGrant = (userId: string, overrides: Row = {}) =>
    world.grant({
      principal_id: userId,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
      ...overrides,
    });
  const administers = () =>
    world.grant({
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    const section = (id: string, organization_id: string) => ({
      id,
      tenant_id: TENANT,
      classes: { organization_id },
      programs: null,
    });
    world = grantWorld({
      class_sections: [
        section(SECTION, SCHOOL),
        section(SIBLING_SECTION, SIBLING),
      ],
      subjects: [{ id: SUBJECT, tenant_id: TENANT, organization_id: SCHOOL }],
      class_subjects: [],
    });
    Object.assign(world.db.class_subjects as object, {
      upsert: ({ create }: { create: Row }) => {
        world.rows('class_subjects').push({ ...create });
        return Promise.resolve(create);
      },
    });
    // The signed-in person holds a teacher grant here: assignable like any.
    world.rows('profiles')[0].full_name = 'Signed In';
    person(GRANT_ONLY, 'Grant Only');
    person(STAFF_MEMBER, 'Staff Member');
    person(SUSPENDED, 'Suspended Member');
    person(ELSEWHERE, 'Sibling Holder');
    person(FOREIGN, 'Foreign Holder');
    teacherGrant(GRANT_ONLY);
    employed(STAFF_MEMBER);
    employed(SUSPENDED, { employment_status: 'suspended' });
    teacherGrant(SUSPENDED);
    teacherGrant(ELSEWHERE, { organization_id: SIBLING });
    teacherGrant(FOREIGN, { tenant_id: OTHER_TENANT });
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const server = () => app!.getHttpServer() as Parameters<typeof request>[0];
  // The application client resolves a caller's cursor inside the caller's scope.
  const start = async () => {
    if (app) return;
    app = await moduleOver({ ...world, db: applyCallerCursorScope(world.db) }, [
      TimetableModule,
    ]);
  };
  const list = async (query: Record<string, string | number> = {}) => {
    await start();
    return request(server())
      .get('/timetables/assign-teacher/candidates')
      .query({ classId: SECTION, ...query });
  };
  const assign = async (userId: string, classId = SECTION) => {
    await start();
    return request(server())
      .post('/timetables/assign-teacher')
      .send({ userId, classId, subjectId: SUBJECT });
  };
  const listed = (body: unknown) => body as Page;

  it('lists a grant-only teacher whom the write then accepts', async () => {
    administers();
    const response = await list();
    expect(response.status).toBe(200);
    const found = listed(response.body).data;
    expect(found).toEqual([
      { user_id: PERSON, staff_id: null, display_name: 'Signed In' },
      { user_id: GRANT_ONLY, staff_id: null, display_name: 'Grant Only' },
      {
        user_id: STAFF_MEMBER,
        staff_id: `staff-${STAFF_MEMBER}`,
        display_name: 'Staff Member',
      },
    ]);
    const chosen = found.find(
      (row) => row.display_name === 'Grant Only',
    ) as Candidate;
    expect((await assign(chosen.user_id)).status).toBe(201);
  });

  it.each([
    ['a suspended record, whatever grant', SUSPENDED],
    ['a holder at a sibling school', ELSEWHERE],
    ['a holder of another tenant', FOREIGN],
  ])('neither lists nor assigns %s', async (_case, userId) => {
    administers();
    expect(
      listed((await list()).body).data.map((row) => row.user_id),
    ).not.toContain(userId);
    expect((await assign(userId)).status).toBe(404);
  });

  it('refuses a caller without the capability as the write does', async () => {
    const read = await list();
    const write = await assign(STAFF_MEMBER);
    expect(read.status).toBe(403);
    expect(write.status).toBe(403);
    expect((read.body as { message: string }).message).toBe(
      (write.body as { message: string }).message,
    );
  });

  it('answers a section outside the granted schools as unknown', async () => {
    administers();
    const read = await list({ classId: SIBLING_SECTION });
    expect(read.status).toBe(404);
    expect((await assign(STAFF_MEMBER, SIBLING_SECTION)).status).toBe(404);
  });

  it('pages by user id and refuses a cursor from outside the list', async () => {
    administers();
    const first = listed((await list({ limit: 2 })).body);
    expect(first.pagination).toBe('LIVE_KEYSET');
    expect(first.meta).toEqual(
      expect.objectContaining({ total: 3, hasMore: true }),
    );
    const second = listed(
      (await list({ limit: 2, after: first.meta.nextCursor as string })).body,
    );
    expect([...first.data, ...second.data].map((row) => row.user_id)).toEqual([
      PERSON,
      GRANT_ONLY,
      STAFF_MEMBER,
    ]);
    expect(second.meta.hasMore).toBe(false);
    expect((await list({ after: FOREIGN })).status).toBe(400);
    // The application's validation pipe applies the DTO's bound.
    await expect(
      validate(
        plainToInstance(AssignableTeacherQueryDto, {
          classId: '80000000-0000-4000-8000-000000000001',
          limit: '101',
        }),
      ),
    ).resolves.toEqual([expect.objectContaining({ property: 'limit' })]);
  });

  it('keeps the slot editor list to staff in live employment', async () => {
    const taught = {
      subject_assignments: [{ tenant_id: TENANT }],
    };
    for (const row of world.rows('staff')) {
      Object.assign(row, {
        users: taught,
        profiles: { full_name: row.user_id },
      });
    }
    world.rows('user_roles').push({
      tenant_id: TENANT,
      user_id: PERSON,
      role: 'school_admin',
      organization_id: SCHOOL,
    });
    const options = new TimetableOptionsService(
      world.db as unknown as PrismaService,
    );
    const page = await options.teachers(TENANT, { limit: 100 }, PERSON);
    expect(page.data.map((row) => row.id)).toEqual([`staff-${STAFF_MEMBER}`]);
    expect(page.meta.total).toBe(1);
  });
});
