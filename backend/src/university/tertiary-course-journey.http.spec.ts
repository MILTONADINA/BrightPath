/**
 * J071 to J073 in one journey over the real module: a learner is registered,
 * the course grade is published, the course that needs it is then accepted and
 * the transcript shows both.
 *
 * Two things the in-memory database cannot do are done by hand here: the
 * `bp_course_enrolment_start` trigger that starts an enrolment for a new seat,
 * and the exam grant source, which ships deny-all (OWNER-GRANT-001).
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ExamCapabilityGrants } from './university-exam-capability.guard';
import { UniversityExamsModule } from './university-exams.module';
import {
  bootstrap,
  grantRow,
  LEARNER,
  OFF_A,
  OFF_B,
  SCHOOL,
  TENANT,
  YEAR,
  type world,
} from './university-registration-grant-world.spec-helper';
import type { Row } from './university-tertiary-prisma.spec-helper';

let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app?.close());

const leaf = { tenant_id: TENANT, organization_id: SCHOOL };
const http = () => request(app.getHttpServer());
const uuid = (n: string) => `${n.repeat(8)}-0000-4000-8000-000000000000`;

/** What the database trigger does for every new reserved seat. */
function startEnrolments() {
  const rows = (w.tables.tertiary_course_enrolments ??= []);
  for (const seat of w.tables.tertiary_course_reservations) {
    if (rows.some((r) => r.reservation_id === seat.id)) continue;
    rows.push({
      id: uuid(String(rows.length + 7)),
      ...leaf,
      student_id: seat.student_id,
      offering_id: seat.offering_id,
      reservation_id: seat.id,
    });
  }
}

const proposal = (offering: string) => ({
  student_id: LEARNER,
  academic_year_id: YEAR,
  semester: 1,
  offering_ids: [offering],
});

async function register(offering: string, intent: string) {
  const evaluated = await http()
    .post('/tertiary/registrations/evaluate')
    .send(proposal(offering))
    .expect(200);
  const body = evaluated.body as Row;
  if (!body.eligible) return body;
  await http()
    .post('/tertiary/registrations/submit')
    .send({
      ...proposal(offering),
      intent_id: intent,
      base_version: body.membership_version,
      all_or_none: true,
      validated_versions: body.validated_versions,
    })
    .expect(200);
  startEnrolments();
  return body;
}

async function grade(offering: string, n: string, mark: string) {
  const enrolment = w.tables.tertiary_course_enrolments.find(
    (e) => e.offering_id === offering,
  )!;
  const exam = uuid(n);
  (w.tables.university_exam_registrations ??= []).push({
    id: exam,
    tenant_id: TENANT,
    student_id: LEARNER,
    course_registration_id: enrolment.id,
  });
  (w.tables.university_exam_mark_entries ??= []).push({
    id: uuid(n === '1' ? '3' : '4'),
    tenant_id: TENANT,
    registration_id: exam,
    mark_version: 1,
    mark,
  });
  await http()
    .post(
      `/university/exams/results/marks/${uuid(n === '1' ? '3' : '4')}/publish`,
    )
    .send({ intent_id: uuid(n === '1' ? 'c' : 'd') })
    .expect((r) => {
      if (r.status !== 201) throw new Error(JSON.stringify(r.body));
    });
}

describe('AC1 offering, registration, grade, prerequisite and transcript', () => {
  it('carries one learner from the first course to the transcript', async () => {
    ({ app, w } = await bootstrap(
      { proven: true, roles: ['registrar', 'admin'], tenantWide: true },
      {},
      {
        modules: [UniversityExamsModule],
        overrides: [
          [ExamCapabilityGrants, { has: () => Promise.resolve(true) }],
        ],
      },
    ));
    w.grants.rows.push(
      grantRow(),
      grantRow({ id: 'grant-t', operations: ['transcript.issue'] }),
    );
    const t = w.tables;
    Object.assign(t.students[0], {
      admission_number: 'U-1',
      first_name: 'Ada',
      last_name: 'Learner',
    });
    for (const [at, code] of [
      [0, 'MTH201'],
      [1, 'PHY201'],
    ] as const) {
      t.course_offerings[at].courses = {
        course_code: code,
        course_name: `${code} course`,
      };
    }
    t.tertiary_course_versions[1].prerequisites = ['MTH201'];
    Object.assign(t.tertiary_semester_links[0], {
      ...leaf,
      period_key: 'tertiary-2026-s1',
      start_date: new Date('2026-01-10'),
      end_date: new Date('2026-05-30'),
    });
    t.university_exam_grading_policies = [
      {
        tenant_id: TENANT,
        policy_version: 1,
        moderation_required: false,
        board_approval_required: false,
        separation_required: false,
        pass_mark: 50,
      },
    ];
    t.university_exam_result_versions = [];
    t.university_exam_result_approvals = [];

    await register(OFF_A, 'first-course');
    const early = await register(OFF_B, 'too-early');
    expect(early.eligible).toBe(false);
    expect(JSON.stringify(early.offerings)).toContain('prerequisite');

    await grade(OFF_A, '1', '72.50');
    const later = await register(OFF_B, 'second-course');
    expect(later.eligible).toBe(true);
    await grade(OFF_B, '2', '61.00');

    const transcript = await http()
      .get(`/university/transcripts/${LEARNER}`)
      .expect(200);
    expect(
      (transcript.body as { lines: Row[] }).lines.map((l) => [
        l.course_code,
        l.mark,
        l.passed,
      ]),
    ).toEqual([
      ['MTH201', '72.50', true],
      ['PHY201', '61.00', true],
    ]);
  });
});
