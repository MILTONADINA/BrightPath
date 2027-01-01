/**
 * b1229 / J002: every read and write of the portal's /students/enrol screen, over
 * HTTP with the real route guards and resolver, for a school administrator who
 * holds only an access_grants row (no user_roles row). Only authentication is
 * stubbed and the database is in memory: no constraint, lock or AppModule global
 * guard is proven here.
 */
// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { academicSession } from '../academic-publication/academic-factor.spec-helper';
import { AcademicCohortVersionController } from '../academic-versions/academic-cohort-version.controller';
import { AcademicCohortVersionService } from '../academic-versions/academic-cohort-version.service';
import { AuditService } from '../audit/audit.service';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { StudentsCoreService } from '../students/students-core.service';
import { StudentsPickerController } from '../students/students-picker.controller';
import { StudentsPickerService } from '../students/students-picker.service';
import { StudentsMutationsService } from '../students/students-mutations.service';
import { StudentsProfileService } from '../students/students-profile.service';
import { StudentsController } from '../students/students.controller';
import { StudentsService } from '../students/students.service';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { openPeriodSeed } from './enrolment-period.spec-helper';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';

const LEARNER = '55555555-5555-4555-8555-555555555555';
const COHORT = '66666666-6666-4666-8666-666666666666';
const CALENDAR = '77777777-7777-4777-8777-777777777777';

function seeded() {
  const period = openPeriodSeed(TENANT, SCHOOL, CALENDAR) as Record<
    string,
    Row[]
  >;
  const learner = (id: string, organization_id: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id,
    first_name: 'Amani',
    last_name: 'Otieno',
    admission_number: id.slice(0, 4),
    current_status: 'active',
    deleted_at: null,
  });
  const tables: Record<string, Row[]> = {
    students: [
      learner(LEARNER, SCHOOL),
      learner('56565656-5656-4565-8565-565656565656', SIBLING),
    ],
    academic_cohort_versions: [
      {
        id: COHORT,
        cohort_key: COHORT,
        version_no: 1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        calendar_version_id: CALENDAR,
        name: 'Grade 4 East',
        level_code: 'G4',
        capacity: 30,
        status: 'published',
        published_at: new Date(),
      },
    ],
  };
  const world = grantWorld({
    ...tables,
    academic_calendar_versions: period.academic_calendar_versions,
    academic_years: period.academic_years,
  });
  // The database default of authorized_at, which the in-memory store lacks.
  const records = world.db.enrolment_prerequisite_records as {
    create: (query: { data: Row }) => Promise<Row>;
  };
  const create = records.create;
  records.create = ({ data }) =>
    create({ data: { authorized_at: new Date(), ...data } });
  return world;
}

async function appOver(
  world: ReturnType<typeof grantWorld>,
  session: Row = {},
) {
  const module = await Test.createTestingModule({
    controllers: [
      EnrolmentPolicyController,
      EnrolmentPrerequisiteController,
      EnrolmentCreateController,
      // Before StudentsController's `:id`, as students.module registers it.
      StudentsPickerController,
      StudentsController,
      AcademicCohortVersionController,
    ],
    providers: [
      EnrolmentPolicyService,
      EnrolmentPrerequisiteService,
      EnrolmentCreateService,
      AcademicCohortVersionService,
      AuditService,
      StudentsService,
      StudentsCoreService,
      StudentsPickerService,
      // The screen writes no student and reads no profile.
      { provide: StudentsMutationsService, useValue: {} },
      { provide: StudentsProfileService, useValue: {} },
      { provide: PrismaService, useValue: world.db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          user: object;
          method: string;
          headers: Record<string, string>;
        }>();
        if (req.method === 'POST')
          academicSession(req, PERSON, TENANT, req.headers['x-factor']);
        req.user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...session,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

describe('BP-ENROLMENT-CREATE-001 enrolment screen admission', () => {
  let world: ReturnType<typeof grantWorld>;
  let app: INestApplication;
  beforeEach(async () => {
    world = seeded();
    app = await appOver(world);
  });
  afterEach(async () => app.close());

  const admin = () =>
    world.grant({
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });

  it.each(['missing', 'expired'])(
    'refuses %s proof on enrolment writes',
    async (proof) => {
      admin();
      for (const path of [
        '/enrolment-prerequisite-policies',
        '/enrolment-prerequisites',
        '/enrolment-memberships',
      ]) {
        const result = await request(app.getHttpServer())
          .post(path)
          .set('x-factor', proof)
          .send({})
          .expect(403);
        expect(result.text).toContain('SECURITY.STEP_UP.REQUIRED');
      }
      expect(world.rows('enrolment_memberships')).toEqual([]);
    },
  );

  it('refuses a label alone at the learner picker', async () => {
    world.rows('user_roles').push({
      user_id: PERSON,
      organization_id: SCHOOL,
      tenant_id: TENANT,
      role: 'admin',
    });
    await request(app.getHttpServer()).get('/students/picker').expect(403);
  });

  it('admits every read and write of the screen for a grant-only school administrator', async () => {
    admin();
    const http = () => request(app.getHttpServer());
    const learners = await http().get('/students?page=1&limit=100').expect(200);
    expect(learners.body.data.map((s: Row) => s.id)).toEqual([LEARNER]);
    const picked = await http().get('/students/picker').expect(200);
    expect(picked.body.items.map((s: Row) => s.id)).toEqual([LEARNER]);
    await http().get('/enrolment-prerequisite-policies/published').expect(200);
    const cohorts = await http().get('/academic/cohorts?limit=100').expect(200);
    expect(cohorts.body.data.map((c: Row) => c.id)).toEqual([COHORT]);
    const draft = await http()
      .post('/enrolment-prerequisite-policies')
      .send({
        organization_id: SCHOOL,
        prerequisite_kinds: ['ACCEPTED_OFFER'],
        intent_id: '91919191-9191-4919-8919-919191919191',
      })
      .expect(201);
    await http()
      .post(`/enrolment-prerequisite-policies/${draft.body.id}/publish`)
      .send({
        organization_id: SCHOOL,
        intent_id: '92929292-9292-4929-8929-929292929292',
      })
      .expect(201);
    // Publication is raw SQL, which the in-memory store does not apply.
    world.rows('enrolment_prerequisite_policy_versions')[0].status =
      'published';
    const record = await http()
      .post('/enrolment-prerequisites')
      .send({
        organization_id: SCHOOL,
        learner_id: LEARNER,
        prerequisite_kind: 'ACCEPTED_OFFER',
        intent_id: '93939393-9393-4939-8939-939393939393',
      })
      .expect(201);
    const membership = await http()
      .post('/enrolment-memberships')
      .send({
        organization_id: SCHOOL,
        learner_id: LEARNER,
        cohort_version_id: COHORT,
        effective_from: '2026-01-19',
        prerequisite_record_id: record.body.id,
        intent_id: '94949494-9494-4949-8949-949494949494',
      })
      .expect(201);
    expect(membership.body.status).toBe('active');
    expect(world.rows('user_roles')).toEqual([]);
  });

  it('refuses every read and write to a person without that grant', async () => {
    const http = () => request(app.getHttpServer());
    await http().get('/students').expect(403);
    await http().get('/students/picker').expect(403);
    await http().get('/academic/cohorts').expect(403);
    await http().get('/enrolment-prerequisite-policies/published').expect(403);
    await http().post('/enrolment-prerequisite-policies').send({}).expect(403);
    await http().post('/enrolment-prerequisites').send({}).expect(403);
    await http().post('/enrolment-memberships').send({}).expect(403);
  });

  const writes = [
    [
      '/enrolment-prerequisite-policies',
      {
        organization_id: SCHOOL,
        prerequisite_kinds: ['ACCEPTED_OFFER'],
        intent_id: '95959595-9595-4959-8959-959595959595',
      },
    ],
    [
      '/enrolment-prerequisites',
      {
        organization_id: SCHOOL,
        learner_id: LEARNER,
        prerequisite_kind: 'ACCEPTED_OFFER',
        intent_id: '96969696-9696-4969-8969-969696969696',
      },
    ],
    [
      '/enrolment-memberships',
      {
        organization_id: SCHOOL,
        learner_id: LEARNER,
        cohort_version_id: COHORT,
        effective_from: '2026-01-19',
        prerequisite_record_id: '97979797-9797-4979-8979-979797979797',
        intent_id: '98989898-9898-4989-8989-989898989898',
      },
    ],
  ] as const;

  it("gives a holder at another school none of this school's rows and no write here", async () => {
    world.grant({
      role: 'school_administrator',
      organization_id: SIBLING,
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });
    const http = () => request(app.getHttpServer());
    const learners = await http().get('/students/picker').expect(200);
    expect(learners.body.items.map((s: Row) => s.id)).not.toContain(LEARNER);
    const cohorts = await http().get('/academic/cohorts').expect(200);
    expect(cohorts.body.data).toEqual([]);
    for (const [path, body] of writes) {
      const answer = await http().post(path).send(body);
      expect([path, [403, 404].includes(answer.status)]).toEqual([path, true]);
    }
    expect(world.rows('enrolment_prerequisite_records')).toEqual([]);
  });

  it.each([
    ['an impersonation session', { impersonationSessionId: 'support-1' }],
    ['a support actor', { actorSub: '30000000-0000-4000-8000-000000000008' }],
  ])(
    'refuses %s every read and write of the screen',
    async (_case, session) => {
      admin();
      await app.close();
      app = await appOver(world, session);
      const http = () => request(app.getHttpServer());
      for (const path of [
        '/students',
        '/students/picker',
        '/academic/cohorts',
        '/enrolment-prerequisite-policies/published',
      ]) {
        const answer = await http().get(path);
        expect([path, answer.status]).toEqual([path, 403]);
      }
      for (const [path, body] of writes) {
        const answer = await http().post(path).send(body);
        expect([path, answer.status]).toEqual([path, 403]);
      }
    },
  );
});
