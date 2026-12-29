/**
 * Feature 30 FR-073 (AS-SC11): an assessment is reviewed by the school that
 * owns it and its class, and a release touches only that school's grades.
 */
import { Global, Logger, Module, type INestApplication } from '@nestjs/common';
import request from 'supertest';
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
import { AssessmentsModule } from '../assessments/assessments.module';
import { AuditService } from '../audit/audit.service';
import { GradesModule } from '../grades/grades.module';

jest.setTimeout(300_000);

/** The audit trail, doubled for every module that records through it. */
@Global()
@Module({
  providers: [
    {
      provide: AuditService,
      useValue: {
        log: () => undefined,
        logAwait: () => Promise.resolve(),
        record: () => Promise.resolve(),
      },
    },
  ],
  exports: [AuditService],
})
class AuditDouble {}

const id = (n: number) => `80000000-0000-4000-8000-0000000000${n}`;
const [DEPARTMENT, SUBJECT, ASSESSMENT] = [id(11), id(12), id(13)];
const [CLASS_HERE, CLASS_THERE, SECTION_THERE] = [id(21), id(22), id(23)];
const [GRADE_HERE, GRADE_THERE] = [id(31), id(32)];
const HERE = '30000000-0000-4000-8000-000000000011';
const THERE = '30000000-0000-4000-8000-000000000012';
const BOTH = '30000000-0000-4000-8000-000000000013';

// The mark-review routes take no stored grant today (ledger BM-202): the
// reviewers hold a seeded `user_roles` label, so this is not an admitting case.
describe('FR-073 NOT_PROVEN (mark-review routes are label-gated today: admitted by role label, not by stored grant) assessment review follows the owning school', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;
  let assessment: Row;

  /** A principal (the two-school one an admin) of `schools`, with the grants. */
  const reviewer = (principal: string, ...schools: string[]) => {
    world.rows('profiles').push({
      id: principal,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    for (const school of schools) {
      world.rows('user_roles').push({
        id: `role-${principal}-${school}`,
        user_id: principal,
        tenant_id: TENANT,
        organization_id: school,
        role: principal === BOTH ? 'admin' : 'principal',
      });
      world.grant({
        principal_id: principal,
        organization_id: school,
        role: 'school_administrator',
        operations: [...ROLE_CAPABILITIES.school_administrator],
      });
    }
  };
  const grade = (gradeId: string, organization_id: string) => ({
    id: gradeId,
    tenant_id: TENANT,
    organization_id,
    assessment_id: ASSESSMENT,
    subject_id: SUBJECT,
    class_sections: { classes: { organization_id }, programs: null },
    entered_by: 'a-teacher',
    marks_obtained: 50,
    max_marks: 100,
    verified_at: null,
    verified_by: null,
    deleted_at: null,
  });
  const classOf = (organization_id: string, classId: string) => ({
    id: classId,
    tenant_id: TENANT,
    organization_id,
  });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    const department = {
      id: DEPARTMENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    };
    const subject = {
      id: SUBJECT,
      tenant_id: TENANT,
      department_id: DEPARTMENT,
      departments: department,
    };
    assessment = {
      id: ASSESSMENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      name: 'Term paper',
      class_section_id: CLASS_HERE,
      classes: classOf(SCHOOL, CLASS_HERE),
      subject_id: SUBJECT,
      subjects: subject,
      term_id: null,
      status: 'verified',
      workflow_status: 'verified',
      max_marks: 100,
      max_marks_exact: 100,
      deleted_at: null,
    };
    world = grantWorld({
      departments: [department],
      subjects: [subject],
      classes: [classOf(SCHOOL, CLASS_HERE), classOf(SIBLING, CLASS_THERE)],
      class_sections: [
        { id: SECTION_THERE, tenant_id: TENANT, class_id: CLASS_THERE },
      ],
      assessments: [assessment],
      grades: [grade(GRADE_HERE, SCHOOL)],
    });
    // The row locks: the assessments the statement names.
    world.db.$queryRaw = (sql: { values?: unknown[] }) =>
      Promise.resolve(
        world
          .rows('assessments')
          .filter((row) => sql.values?.flat().includes(row.id)),
      );
    // The compare-and-set write of an assessment edit: the double has none.
    Object.assign(world.db.assessments as object, {
      updateManyAndReturn: ({ data }: { data: Row }) =>
        Promise.resolve([Object.assign(assessment, data)]),
    });
    reviewer(HERE, SCHOOL);
    reviewer(THERE, SIBLING);
    reviewer(BOTH, SCHOOL, SIBLING);
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const as = async (
    sub: string,
    module: typeof GradesModule | typeof AssessmentsModule,
  ) => {
    await app?.close();
    app = await moduleOver(world, [AuditDouble, module], { sub });
    return request(app.getHttpServer() as Parameters<typeof request>[0]);
  };
  const publish = async (sub: string) =>
    (await as(sub, GradesModule))
      .patch('/grades/assessments/publish')
      .send({ assessmentIds: [ASSESSMENT] });
  const stamped = () =>
    world
      .rows('grades')
      .filter((row) => row.verified_by !== null)
      .map((row) => row.id);

  it('the owning school publishes its grades; the other school cannot', async () => {
    expect((await publish(THERE)).status).toBe(404);
    expect(stamped()).toEqual([]);
    expect((await publish(HERE)).status).toBe(200);
    expect(stamped()).toEqual([GRADE_HERE]);
  });

  it('one grade of another school refuses the whole release, to both', async () => {
    world.rows('grades').push(grade(GRADE_THERE, SIBLING));
    for (const sub of [HERE, THERE]) {
      expect((await publish(sub)).status).toBe(404);
    }
    expect(stamped()).toEqual([]);
  });

  it('refuses to re-point an assessment to a class of another school', async () => {
    assessment.status = 'draft';
    const answer = await (
      await as(BOTH, AssessmentsModule)
    )
      .patch(`/assessments/${ASSESSMENT}`)
      .send({ class_section_id: SECTION_THERE });
    expect(answer.status).toBe(400);
    expect(assessment.class_section_id).toBe(CLASS_HERE);
    assessment.status = 'verified';
    expect((await publish(THERE)).status).toBe(404);
    expect((await publish(HERE)).status).toBe(200);
  });

  it('a stored school that disagrees with its class is reviewed by neither', async () => {
    Object.assign(assessment, {
      class_section_id: CLASS_THERE,
      classes: classOf(SIBLING, CLASS_THERE),
    });
    for (const sub of [HERE, THERE, BOTH]) {
      expect((await publish(sub)).status).toBe(404);
    }
    expect(stamped()).toEqual([]);
  });
});
