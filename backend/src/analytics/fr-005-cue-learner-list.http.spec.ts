/**
 * Feature 63 FR-005, FR-007, journey J062 (PROVISIONAL, open question 6): the
 * open support cues grouped by learner, each with its reasons and no score,
 * level or rank. Real route, capability guard, grant reader and audience; only
 * authentication and the database are replaced. The caller holds access_grants
 * rows only.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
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
const PATH = `/analytics/support-cues/learners?organization_id=${SCHOOL}`;
const TAUGHT = '50000000-0000-4000-8000-000000000001';
const UNTAUGHT = '50000000-0000-4000-8000-000000000002';
const ELSEWHERE = '50000000-0000-4000-8000-000000000003';
const STAFF = '80000000-0000-4000-8000-000000000001';
const SECTION = '90000000-0000-4000-8000-000000000001';

const cue = (
  n: number,
  student_id: string,
  over: Row = {},
  organization_id = SCHOOL,
): Row => ({
  id: `40000000-0000-4000-8000-00000000000${n}`,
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
  ...over,
});

const student = (id: string, first_name: string, over: Row = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  first_name,
  last_name: 'Learner',
  admission_number: `ADM-${first_name}`,
  deleted_at: null,
  ...over,
});

const teaching = (): Record<string, Row[]> => ({
  staff: [{ id: STAFF, tenant_id: TENANT, user_id: PERSON, deleted_at: null }],
  class_sections: [
    {
      id: SECTION,
      tenant_id: TENANT,
      class_teacher_id: STAFF,
      is_active: true,
    },
  ],
  student_enrollments: [
    {
      id: 'e1',
      tenant_id: TENANT,
      student_id: TAUGHT,
      class_section_id: SECTION,
      status: 'active',
      deleted_at: null,
      academic_years: { tenant_id: TENANT, is_current: true },
      students: { tenant_id: TENANT, organization_id: SCHOOL },
    },
  ],
});

const world = (tables: Record<string, Row[]> = {}) =>
  grantWorld({
    ...teaching(),
    students: [student(TAUGHT, 'Asha'), student(UNTAUGHT, 'Brian')],
    support_cues: [
      cue(1, TAUGHT),
      cue(2, TAUGHT, {
        state: 'UNDER_REVIEW',
        reason_codes: ['MISSED_SUBMISSIONS'],
      }),
      cue(3, UNTAUGHT),
      cue(4, TAUGHT, { state: 'DISMISSED' }),
      cue(5, TAUGHT, {}, SIBLING),
    ],
    ...tables,
  });

const asAdministrator = (w: GrantWorld) => {
  w.named(CAPABILITY);
  w.grant({ role: 'school_administrator' });
  return w;
};

/** The pipe app-setup.ts installs; it must be bound before the routes are. */
@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
class PipeModule {}

const learners = (body: { rows: Row[] }) => body.rows.map((r) => r.studentId);

describe('FR-005 support cues by learner (J062)', () => {
  let app: INestApplication;
  const over = async (w: GrantWorld, user: Row = {}) => {
    app = await moduleOver(w, [AnalyticsModule, PipeModule], user);
    return request(app.getHttpServer());
  };
  afterEach(async () => {
    await app?.close();
  });

  it('gives a grant-only class teacher each taught learner with reasons', async () => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (await over(w)).get(PATH);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      rows: [
        {
          studentId: TAUGHT,
          firstName: 'Asha',
          lastName: 'Learner',
          admissionNumber: 'ADM-Asha',
          cues: [
            {
              cueId: '40000000-0000-4000-8000-000000000001',
              state: 'SUGGESTED',
              reasonCodes: ['LOW_ENGAGEMENT'],
              sources: ['submissions'],
              missingSources: ['forum_posts'],
              limits: 'Incomplete activity trace.',
            },
            {
              cueId: '40000000-0000-4000-8000-000000000002',
              state: 'UNDER_REVIEW',
              reasonCodes: ['MISSED_SUBMISSIONS'],
              sources: ['submissions'],
              missingSources: ['forum_posts'],
              limits: 'Incomplete activity trace.',
            },
          ],
        },
      ],
      nextCursor: null,
      pagination: 'LIVE_KEYSET',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/score|level|rank|severity/i);
    expect(w.rows('user_roles')).toEqual([]);
  });

  it('pages the whole school to an administrator-grant holder', async () => {
    const http = await over(asAdministrator(world()));
    const first = await http.get(`${PATH}&limit=1`);
    expect(first.status).toBe(200);
    expect(learners(first.body)).toEqual([TAUGHT]);
    expect(first.body.nextCursor).toBe(TAUGHT);
    const next = await http.get(`${PATH}&limit=1&cursor=${TAUGHT}`);
    expect(learners(next.body)).toEqual([UNTAUGHT]);
    expect(next.body.nextCursor).toBeNull();
  });

  it('leaves out a learner record of another school or a deleted one', async () => {
    const w = asAdministrator(
      world({
        students: [
          student(TAUGHT, 'Asha', { deleted_at: new Date('2020-01-01') }),
          student(UNTAUGHT, 'Brian'),
          student(ELSEWHERE, 'Cara', { organization_id: SIBLING }),
        ],
        support_cues: [cue(1, TAUGHT), cue(3, UNTAUGHT), cue(6, ELSEWHERE)],
      }),
    );
    const res = await (await over(w)).get(PATH);
    expect(res.status).toBe(200);
    expect(learners(res.body)).toEqual([UNTAUGHT]);
  });

  it('reads no learner, cue or name of another tenant', async () => {
    const other = { tenant_id: '10000000-0000-4000-8000-000000000002' };
    const w = asAdministrator(
      world({
        students: [student(TAUGHT, 'Asha'), student(UNTAUGHT, 'Brian', other)],
        support_cues: [cue(1, TAUGHT), cue(2, TAUGHT, other), cue(3, UNTAUGHT)],
      }),
    );
    const res = await (await over(w)).get(PATH);
    expect(res.status).toBe(200);
    expect(learners(res.body)).toEqual([TAUGHT]);
    expect(res.body.rows[0].cues).toHaveLength(1);
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    const w = world();
    arrange(w);
    const res = await (await over(w)).get(PATH);
    expect(res.status).toBe(403);
  });

  it('refuses more than 2000 flagged learners, counted after the audience', async () => {
    const flagged = Array.from({ length: 2001 }, (_, n) => {
      const id = `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
      return cue(3, id, { id });
    });
    const tables = { support_cues: [cue(1, TAUGHT), ...flagged] };
    const whole = await over(asAdministrator(world(tables)));
    expect((await whole.get(PATH)).status).toBe(403);
    await app.close();
    const teacher = world(tables);
    teacher.named(CAPABILITY);
    const res = await (await over(teacher)).get(PATH);
    expect(res.status).toBe(200);
    expect(learners(res.body)).toEqual([TAUGHT]);
  });

  it('refuses a holder who teaches no class now', async () => {
    const w = world({ class_sections: [] });
    w.named(CAPABILITY);
    const res = await (await over(w)).get(PATH);
    expect(res.status).toBe(403);
  });

  it('refuses a school outside the grant', async () => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (
      await over(w)
    ).get(`/analytics/support-cues/learners?organization_id=${SIBLING}`);
    expect([403, 404]).toContain(res.status);
  });

  it('refuses the holder identity while impersonated', async () => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (
      await over(w, { actorSub: '30000000-0000-4000-8000-000000000009' })
    ).get(PATH);
    expect(res.status).toBe(403);
  });

  it.each([
    ['no school', '/analytics/support-cues/learners'],
    ['a page over 100', `${PATH}&limit=101`],
    ['a cursor that is not an id', `${PATH}&cursor=x`],
  ])('rejects %s', async (_name, path) => {
    const w = world();
    w.named(CAPABILITY);
    const res = await (await over(w)).get(path);
    expect(res.status).toBe(400);
  });
});
