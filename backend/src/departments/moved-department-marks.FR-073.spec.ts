/**
 * Feature 30 FR-073 (AS-SC10): marks stay with their school. A department that
 * moves carries no other school's grades to the new school's reviewer, whether
 * the marks existed at the move or were entered after it.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import {
  grantWorld,
  moduleOver,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { HodModule } from '../hod/hod.module';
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

const DEPARTMENT = '40000000-0000-4000-8000-000000000001';
const SUBJECT = '40000000-0000-4000-8000-000000000002';
const OWN_MARK = '70000000-0000-4000-8000-000000000001';
const UNSET_MARK = '70000000-0000-4000-8000-000000000002';
const OLD_REVIEWER = '30000000-0000-4000-8000-000000000011';
const NEW_REVIEWER = '30000000-0000-4000-8000-000000000012';

// The mark-review routes take no stored grant today (ledger BM-202): the
// reviewers hold a seeded `user_roles` label, so this is not an admitting case.
describe('FR-073 NOT_PROVEN (mark-review routes are label-gated today: the reviewer is admitted by role label, not by stored grant) marks of a moved department stay with their school', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;
  let subject: Row;

  /** A principal of `school` who holds the grade approval grant there. */
  const reviewer = (id: string, school: string) => {
    world.rows('profiles').push({
      id,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    world.rows('user_roles').push({
      id: `role-${id}`,
      user_id: id,
      tenant_id: TENANT,
      organization_id: school,
      role: 'principal',
    });
    world.grant({
      principal_id: id,
      organization_id: school,
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });
  };

  /** A mark of the old school, entered after the department has moved. */
  const mark = (id: string, organization_id: string | null) =>
    world.rows('grades').push({
      id,
      tenant_id: TENANT,
      organization_id,
      subject_id: SUBJECT,
      subjects: subject,
      class_sections: {
        classes: { organization_id: SCHOOL },
        programs: null,
      },
      entered_by: 'a-teacher-of-the-old-school',
      verified_at: null,
      verified_by: null,
      deleted_at: null,
      created_at: new Date('2026-12-01T00:00:00Z'),
    });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(async () => {
    const department = {
      id: DEPARTMENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      name: 'Science',
      head_of_department_id: null,
      is_active: true,
    };
    // The subject's department is the same row the move rewrites.
    subject = {
      id: SUBJECT,
      tenant_id: TENANT,
      department_id: DEPARTMENT,
      departments: department,
    };
    world = grantWorld({
      departments: [department],
      subjects: [subject],
      grades: [],
      assessments: [],
      staff: [],
      staff_departments: [],
      hod_assignments: [],
      department_delegations: [],
    });
    // The mover manages departments at both schools.
    world.grant({ role: 'teacher', organization_id: SIBLING });
    world.named('department.manage');
    world.named('department.manage', { organization_id: SIBLING });
    reviewer(OLD_REVIEWER, SCHOOL);
    reviewer(NEW_REVIEWER, SIBLING);

    app = await moduleOver(world, [DepartmentsModule]);
    await request(app.getHttpServer() as Parameters<typeof request>[0])
      .patch(`/departments/${DEPARTMENT}`)
      .send({ school_id: SIBLING })
      .expect(200);
    await app.close();
    mark(OWN_MARK, SCHOOL);
    mark(UNSET_MARK, null);
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const as = async (sub: string) => {
    app = await moduleOver(world, [HodModule], { sub });
    // The audit trail is doubled: the verify route records through it.
    Object.assign(app.get(AuditService), { log: jest.fn() });
    return request(app.getHttpServer() as Parameters<typeof request>[0]);
  };
  const listed = (body: unknown) =>
    (body as { id: string }[]).map((row) => row.id).sort();
  const verified = (id: string) =>
    world.rows('grades').find((row) => row.id === id)?.verified_by;

  it('the new school reviewer sees none of them and verifies none', async () => {
    const http = await as(NEW_REVIEWER);
    const queue = await http.get(
      `/hod/department/${DEPARTMENT}/grades/pending`,
    );
    expect([queue.status, listed(queue.body)]).toEqual([200, []]);
    for (const id of [OWN_MARK, UNSET_MARK]) {
      const answer = await http
        .post('/hod/grades/verify')
        .send({ gradeIds: [id] });
      expect(answer.status).toBeGreaterThanOrEqual(400);
      expect(verified(id)).toBeNull();
    }
  });

  it('the old school reviewer still sees them and verifies them', async () => {
    const http = await as(OLD_REVIEWER);
    const queue = await http.get(
      `/hod/department/${DEPARTMENT}/grades/pending`,
    );
    expect([queue.status, listed(queue.body)]).toEqual([
      200,
      [OWN_MARK, UNSET_MARK],
    ]);
    await http
      .post('/hod/grades/verify')
      .send({ gradeIds: [OWN_MARK, UNSET_MARK] })
      .expect(201);
    expect([verified(OWN_MARK), verified(UNSET_MARK)]).toEqual([
      OLD_REVIEWER,
      OLD_REVIEWER,
    ]);
  });
});
