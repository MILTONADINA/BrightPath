/**
 * Feature 63 FR-005, journey J061 (PROVISIONAL, open question 6): the support
 * cue review queue admits a person who holds only the stored named grant
 * `analytics.support_cue.review` at the school, through the real route, guard,
 * reader and store. Only authentication and the database are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { AnalyticsModule } from './analytics.module';

const CAPABILITY = 'analytics.support_cue.review';
const CUE = '40000000-0000-4000-8000-000000000001';
const QUEUE = `/analytics/support-cues?organization_id=${SCHOOL}`;

const TAUGHT = '50000000-0000-4000-8000-000000000001';
const UNTAUGHT = '50000000-0000-4000-8000-000000000002';
const OTHER_CUE = '40000000-0000-4000-8000-000000000003';
const STAFF = '80000000-0000-4000-8000-000000000001';
const SECTION = '90000000-0000-4000-8000-000000000001';
const OTHER_SECTION = '90000000-0000-4000-8000-000000000002';
const CURRENT = { tenant_id: TENANT, is_current: true };

const cue = (
  id: string,
  organization_id: string,
  student_id = TAUGHT,
): Row => ({
  id,
  tenant_id: TENANT,
  organization_id,
  student_id,
  reason_codes: ['LOW_ENGAGEMENT'],
  sources: ['submissions'],
  missing_sources: ['forum_posts'],
  limits: 'Incomplete activity trace.',
  state: 'SUGGESTED',
  intent_id: null,
  source_value_id: null,
  reviewed_by: null,
  reviewed_at: null,
});

const section = (id: string, class_teacher_id: string | null): Row => ({
  id,
  tenant_id: TENANT,
  class_teacher_id,
  is_active: true,
});

const enrolment = (
  student_id: string,
  class_section_id: string,
  academic_years: Row = CURRENT,
  school: string = SCHOOL,
): Row => ({
  id: `${student_id}:${class_section_id}`,
  tenant_id: TENANT,
  student_id,
  class_section_id,
  status: 'active',
  deleted_at: null,
  academic_years,
  students: { tenant_id: TENANT, organization_id: school },
});

/** The holder is class teacher of the section TAUGHT sits in, and no other. */
const teaching = (): Record<string, Row[]> => ({
  staff: [{ id: STAFF, tenant_id: TENANT, user_id: PERSON, deleted_at: null }],
  class_sections: [section(SECTION, STAFF), section(OTHER_SECTION, null)],
  student_enrollments: [
    enrolment(TAUGHT, SECTION),
    enrolment(UNTAUGHT, OTHER_SECTION),
  ],
});

const lesson = (
  timetable: Row = {},
  class_section_id: string = SECTION,
): Row => ({
  id: `lesson-${class_section_id}`,
  tenant_id: TENANT,
  teacher_id: STAFF,
  class_section_id,
  timetables: {
    tenant_id: TENANT,
    is_active: true,
    effective_from: new Date('2020-01-01'),
    effective_to: null,
    ...timetable,
  },
});

const classSubject = (effective_to: Date | null = null): Row => ({
  id: 's1',
  tenant_id: TENANT,
  teacher_id: PERSON,
  class_section_id: SECTION,
  effective_to,
});

/** No class teacher anywhere, so a case rests on the one relation it adds. */
const teachingOnlyBy = (tables: Record<string, Row[]>) => ({
  ...teaching(),
  class_sections: [section(SECTION, null)],
  ...tables,
});

const world = (tables: Record<string, Row[]> = teaching()) =>
  grantWorld({
    support_cues: [
      cue(CUE, SCHOOL),
      cue('40000000-0000-4000-8000-000000000002', SIBLING),
    ],
    ...tables,
  });

/** Two open cues at SCHOOL: one learner the holder teaches, one not. */
const twoLearners = (tables: Record<string, Row[]> = teaching()) =>
  world({
    ...tables,
    support_cues: [cue(CUE, SCHOOL), cue(OTHER_CUE, SCHOOL, UNTAUGHT)],
  });

const review = (intent: number) => ({
  intent_id: `60000000-0000-4000-8000-00000000001${intent}`,
  outcome: 'DISMISS',
});

const ids = (body: { rows: Row[] }) => body.rows.map((r) => r.cueId);

describe('FR-005 support cue review queue: stored grant-only holder', () => {
  let app: INestApplication;
  const over = async (w: GrantWorld, user: Row = {}) => {
    app = await moduleOver(w, [AnalyticsModule], user);
    return request(app.getHttpServer());
  };
  afterEach(async () => {
    await app?.close();
  });

  it('lists the cues of the granted school to the holder', async () => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(200);
    expect(res.body.totalOpen).toBe(1);
    expect(res.body.rows.map((r: Row) => r.cueId)).toEqual([CUE]);
    expect(w.rows('user_roles')).toEqual([]);
  });

  it('records the holder review of one cue', async () => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (
      await over(w)
    )
      .post(`/analytics/support-cues/${CUE}/review`)
      .send({
        intent_id: '60000000-0000-4000-8000-000000000001',
        outcome: 'DISMISS',
      });
    expect(res.status).toBe(200);
    expect(w.rows('support_cues')[0].state).toBe('DISMISSED');
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    const w = world();
    arrange(w);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(403);
  });

  it('refuses a holder asking for a school outside the grant', async () => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (
      await over(w)
    ).get(`/analytics/support-cues?organization_id=${SIBLING}`);
    expect([403, 404]).toContain(res.status);
  });

  it('refuses the holder identity while impersonated', async () => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (
      await over(w, { actorSub: '30000000-0000-4000-8000-000000000009' })
    ).get(QUEUE);
    expect(res.status).toBe(403);
  });

  it('binds no other analytics capability', async () => {
    const w = world();
    w.named('analytics.support_cue.generate');
    w.named('analytics.participation.contest.review');
    const res = await (
      await over(w)
    )
      .post(
        '/analytics/support-cues/indicator-values/70000000-0000-4000-8000-000000000001/cues',
      )
      .send({ intent_id: '60000000-0000-4000-8000-000000000002' });
    expect(res.status).toBe(403);
  });

  // Feature 63 Data Ownership, Scope, and its required negative case.
  const PATHS = [
    QUEUE,
    `/analytics/support-cues/review-queue?organization_id=${SCHOOL}`,
  ];

  it.each(PATHS)('refuses an unassigned holder on %s', async (path) => {
    const w = twoLearners({});
    w.named(CAPABILITY);
    const res = await (await over(w)).get(path);
    expect(res.status).toBe(403);
  });

  it('refuses an unassigned holder reviewing a cue', async () => {
    const w = twoLearners({});
    w.named(CAPABILITY);
    const res = await (
      await over(w)
    )
      .post(`/analytics/support-cues/${CUE}/review`)
      .send(review(1));
    expect(res.status).toBe(404);
    expect(w.rows('support_cues')[0].state).toBe('SUGGESTED');
  });

  it.each(PATHS)(
    'lists and counts only the taught learners on %s',
    async (path) => {
      const w = twoLearners();
      w.named(CAPABILITY);
      const res = await (await over(w)).get(path);
      expect(res.status).toBe(200);
      expect(ids(res.body)).toEqual([CUE]);
      expect(res.body.totalOpen).toBe(1);
    },
  );

  it('refuses a review of a cue of an untaught learner', async () => {
    const w = twoLearners();
    w.named(CAPABILITY);
    const res = await (
      await over(w)
    )
      .post(`/analytics/support-cues/${OTHER_CUE}/review`)
      .send(review(2));
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('SUPPORT_CUE.NOT_FOUND');
    expect(w.rows('support_cues')[1].state).toBe('SUGGESTED');
  });

  it.each([
    ['a lesson of an active timetable', { timetable_entries: [lesson()] }],
    [
      'a lesson of a timetable that ends later',
      {
        timetable_entries: [lesson({ effective_to: new Date('2099-01-01') })],
      },
    ],
    ['a live subject of the class', { class_subjects: [classSubject()] }],
    [
      'a subject that ends later',
      { class_subjects: [classSubject(new Date('2099-01-01'))] },
    ],
  ])('counts %s as an assignment', async (_name, tables) => {
    const w = twoLearners(teachingOnlyBy(tables));
    w.named(CAPABILITY);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([CUE]);
  });

  it.each([
    [
      'a lesson of an inactive timetable',
      { timetable_entries: [lesson({ is_active: false })] },
    ],
    [
      'a lesson of an ended timetable',
      {
        timetable_entries: [lesson({ effective_to: new Date('2020-12-31') })],
      },
    ],
    [
      'a lesson of a future-dated timetable',
      {
        timetable_entries: [lesson({ effective_from: new Date('2099-01-01') })],
      },
    ],
    [
      'an ended subject of the class',
      { class_subjects: [classSubject(new Date('2020-12-31'))] },
    ],
    [
      'the class teacher of an inactive section',
      {
        class_sections: [{ ...section(SECTION, STAFF), is_active: false }],
      },
    ],
  ])('does not count %s', async (_name, tables) => {
    const w = twoLearners(teachingOnlyBy(tables));
    w.named(CAPABILITY);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(403);
  });

  it('follows the successor of a superseded timetable', async () => {
    const w = twoLearners(
      teachingOnlyBy({
        class_sections: [section(SECTION, null), section(OTHER_SECTION, null)],
        timetable_entries: [
          lesson({ is_active: false }),
          lesson({}, OTHER_SECTION),
        ],
      }),
    );
    w.named(CAPABILITY);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([OTHER_CUE]);
    expect(res.body.totalOpen).toBe(1);
  });

  it('does not replay a review once the timetable is deactivated', async () => {
    const w = twoLearners(teachingOnlyBy({ timetable_entries: [lesson()] }));
    w.named(CAPABILITY);
    const http = await over(w);
    const path = `/analytics/support-cues/${CUE}/review`;
    expect((await http.post(path).send(review(4))).status).toBe(200);
    (w.rows('timetable_entries')[0].timetables as Row).is_active = false;
    expect((await http.post(path).send(review(4))).status).toBe(404);
  });

  it('gives no learner for an assignment in a closed year', async () => {
    const closed = { tenant_id: TENANT, is_current: false };
    const w = twoLearners({
      ...teaching(),
      student_enrollments: [enrolment(TAUGHT, SECTION, closed)],
    });
    w.named(CAPABILITY);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([]);
    expect(res.body.totalOpen).toBe(0);
  });

  it('lists the whole school to an administrator-grant holder', async () => {
    const w = twoLearners({});
    w.named(CAPABILITY);
    w.grant({ role: 'school_administrator' });
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([CUE, OTHER_CUE]);
    expect(res.body.totalOpen).toBe(2);
  });

  it('does not replay a review once the assignment has ended', async () => {
    const w = twoLearners();
    w.named(CAPABILITY);
    const http = await over(w);
    const path = `/analytics/support-cues/${CUE}/review`;
    expect((await http.post(path).send(review(3))).status).toBe(200);
    w.rows('class_sections')[0].class_teacher_id = null;
    expect((await http.post(path).send(review(3))).status).toBe(404);
  });

  it('gives no learner for an assignment at another school', async () => {
    const w = twoLearners({
      ...teaching(),
      student_enrollments: [enrolment(TAUGHT, SECTION, CURRENT, SIBLING)],
    });
    w.named(CAPABILITY);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([]);
    expect(res.body.totalOpen).toBe(0);
  });

  it.each([
    ['at a sibling school', { organization_id: SIBLING }],
    ['that has ended', { effective_to: new Date('2020-01-01T00:00:00Z') }],
  ])(
    'refuses an unassigned holder with an administrator grant %s',
    async (_name, overrides) => {
      const w = twoLearners({});
      w.named(CAPABILITY);
      w.grant({ role: 'school_administrator', ...overrides });
      const res = await (await over(w)).get(QUEUE);
      expect(res.status).toBe(403);
    },
  );

  it('refuses rather than cutting short an over-bound assignment list', async () => {
    const w = twoLearners({
      ...teaching(),
      class_sections: Array.from({ length: 501 }, (_, n) =>
        section(`section-${n}`, STAFF),
      ),
    });
    w.named(CAPABILITY);
    const res = await (await over(w)).get(QUEUE);
    expect(res.status).toBe(403);
  });
});
