/**
 * Feature 63 FR-023 (J062): one learner's published indicators, walked over
 * HTTP by a teacher holding only the stored grant, or a holder of the welfare
 * grant. Only authentication and the database are replaced.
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
import {
  grantThroughDoor,
  rawReads,
} from '../auth/role-grants/grant-door.spec-helper';
import { AnalyticsModule } from './analytics.module';

const TEACHER = 'analytics.participation.indicators.read';
const WELFARE = 'analytics.learner_indicators.welfare_read';
const TAUGHT = '50000000-0000-4000-8000-000000000001';
const OTHER = '50000000-0000-4000-8000-000000000002';
const AWAY = '50000000-0000-4000-8000-000000000003';
const STAFF = '80000000-0000-4000-8000-000000000001';
const MINE = '90000000-0000-4000-8000-000000000001';
const THEIRS = '90000000-0000-4000-8000-000000000002';
const APPROVED = '70000000-0000-4000-8000-000000000001';
const UNAPPROVED = '70000000-0000-4000-8000-000000000002';
const BASE = `/analytics/schools/${SCHOOL}`;
const TEACH = `${BASE}/taught-learners`;
const CARE = `${BASE}/welfare-learners`;

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class Validation {}

const learner = (id: string, school = SCHOOL): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: school,
  deleted_at: null,
  first_name: 'Learner',
  middle_name: null,
  last_name: id.slice(-1),
  admission_number: `A${id.slice(-1)}`,
});

const enrolment = (student: Row, class_section_id: string): Row => ({
  id: `${String(student.id)}:${class_section_id}`,
  tenant_id: TENANT,
  student_id: student.id,
  class_section_id,
  status: 'active',
  deleted_at: null,
  academic_years: { tenant_id: TENANT, is_current: true },
  students: student,
});

const definition = (id: string, approved_by: string | null): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  code: approved_by ? 'engagement' : 'draft-only',
  version_no: 2,
  inputs: ['materials_opened', 'forum_posts'],
  approved_by,
  formula_ref: 'raw_count_sum',
  window_days: 30,
  permitted_use: 'learner support',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
});

const value = (id: string, definition_id: string, student_id: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  definition_id,
  student_id,
  window_start: new Date('2026-09-01T00:00:00Z'),
  window_end: new Date('2026-09-30T00:00:00Z'),
  value: null,
  completeness: {
    present: [],
    missing: ['materials_opened', 'forum_posts'],
    stale: [],
  },
  created_at: new Date('2026-10-01T00:00:00Z'),
});

const world = () => {
  const taught = learner(TAUGHT);
  // The relation the class read filters on.
  taught.student_enrollments = [
    {
      tenant_id: TENANT,
      class_section_id: MINE,
      status: 'active',
      deleted_at: null,
    },
  ];
  const other = learner(OTHER);
  const away = learner(AWAY, SIBLING);
  return grantWorld({
    students: [taught, other, away],
    staff: [
      { id: STAFF, tenant_id: TENANT, user_id: PERSON, deleted_at: null },
    ],
    class_sections: [
      {
        id: MINE,
        tenant_id: TENANT,
        class_teacher_id: STAFF,
        classes: { organization_id: SCHOOL },
        is_active: true,
      },
      {
        id: THEIRS,
        tenant_id: TENANT,
        class_teacher_id: null,
        classes: { organization_id: SCHOOL },
        is_active: true,
      },
    ],
    student_enrollments: [enrolment(taught, MINE), enrolment(other, THEIRS)],
    analytics_collection_policy_versions: [
      {
        id: 'p1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        collection_code: 'participation.indicators',
        version_no: 1,
        state: 'ACTIVE',
      },
    ],
    participation_indicator_definitions: [
      definition(APPROVED, PERSON),
      definition(UNAPPROVED, null),
    ],
    participation_indicator_values: [
      value('v1', APPROVED, TAUGHT),
      value('v2', UNAPPROVED, TAUGHT),
    ],
  });
};

describe('FR-023 one learner indicator view (J062)', () => {
  let app: INestApplication;
  const over = async (w: GrantWorld, factor = true, user: Row = {}) => {
    w.db.$queryRaw = rawReads({ factor });
    app = await moduleOver(w, [AnalyticsModule, Validation], {
      sessionId: 's-1',
      ...user,
    });
    return request(app.getHttpServer());
  };
  const holding = (capability: string) => {
    const w = world();
    w.named(capability);
    return w;
  };
  afterEach(async () => {
    await app?.close();
  });

  it('shows a teacher the approved values of a learner they teach, without a score', async () => {
    const w = holding(TEACHER);
    const res = await (await over(w)).get(`${TEACH}/${TAUGHT}/indicators`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      {
        value_id: 'v1',
        code: 'engagement',
        version: 2,
        sources: ['materials_opened', 'forum_posts'],
        value: null,
        missing: ['materials_opened', 'forum_posts'],
        stale: [],
        window_start: '2026-09-01T00:00:00.000Z',
        window_end: '2026-09-30T00:00:00.000Z',
        computed_at: '2026-10-01T00:00:00.000Z',
      },
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(/score|risk|level/i);
    expect(w.rows('audit_logs')).toMatchObject([
      {
        user_id: PERSON,
        resource_type: 'learner_indicator_view',
        resource_id: TAUGHT,
        school_id: SCHOOL,
        changes: { basis: 'TEACHES_LEARNER' },
      },
    ]);
  });

  it('from an empty school: granted at the door, computed by the class read, then viewed', async () => {
    const w = world();
    w.rows('participation_indicator_values').splice(0);
    await grantThroughDoor(w, TEACHER);
    const http = await over(w);
    const before = await http.get(`${TEACH}/${TAUGHT}/indicators`);
    expect(before.body.data).toEqual([]);

    const computed = await http.get(
      `/analytics/participation/indicators?classId=${MINE}&definitionId=${APPROVED}` +
        '&from=2026-09-01T00:00:00.000Z&to=2026-09-30T00:00:00.000Z',
    );
    expect(computed.status).toBe(200);
    expect(computed.body.rows).toHaveLength(1);

    const res = await http.get(`${TEACH}/${TAUGHT}/indicators`);
    expect(res.body.data).toMatchObject([
      {
        value_id: computed.body.rows[0].valueId,
        code: 'engagement',
        version: 2,
        value: '0',
        missing: ['forum_posts'],
      },
    ]);
  });

  it.each(refusals(TEACHER))(
    'refuses the class indicator read with %s and stores nothing',
    async (_n, arrange) => {
      const w = world();
      arrange(w);
      w.rows('participation_indicator_values').splice(0);
      const res = await (
        await over(w)
      ).get(
        `/analytics/participation/indicators?classId=${MINE}&definitionId=${APPROVED}` +
          '&from=2026-09-01T00:00:00.000Z&to=2026-09-30T00:00:00.000Z',
      );
      expect([403, 404]).toContain(res.status);
      expect(w.rows('participation_indicator_values')).toEqual([]);
    },
  );

  const classRead = (http: Awaited<ReturnType<typeof over>>) =>
    http.get(
      `/analytics/participation/indicators?classId=${MINE}&definitionId=${APPROVED}` +
        '&from=2026-09-01T00:00:00.000Z&to=2026-09-30T00:00:00.000Z',
    );

  it('stores nothing when the grant ends while the class read waits', async () => {
    const w = world();
    w.rows('participation_indicator_values').splice(0);
    const grant = w.named(TEACHER);
    const http = await over(w);
    w.db.$executeRaw = () => {
      w.revoke(grant);
      return Promise.resolve(1);
    };
    const res = await classRead(http);
    expect(res.status).toBe(403);
    expect(w.rows('participation_indicator_values')).toEqual([]);
  });

  it('gives a later reader nothing without their own live grant', async () => {
    const w = world();
    w.rows('participation_indicator_values').splice(0);
    const grant = w.named(TEACHER);
    const http = await over(w);
    expect((await classRead(http)).status).toBe(200);
    const stored = w.rows('participation_indicator_values').length;
    w.revoke(grant);
    expect((await classRead(http)).status).toBe(403);
    expect(w.rows('participation_indicator_values')).toHaveLength(stored);
  });

  it('lists only the learners the teacher teaches', async () => {
    const res = await (await over(holding(TEACHER))).get(TEACH);
    expect(res.body.data.map((r: Row) => r.id)).toEqual([TAUGHT]);
  });

  it('lets the welfare holder open any learner of the school, and audits it', async () => {
    const w = holding(WELFARE);
    const http = await over(w);
    const list = await http.get(CARE);
    expect(list.body.data.map((r: Row) => r.id)).toEqual([TAUGHT, OTHER]);
    const res = await http.get(`${CARE}/${OTHER}/indicators`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(w.rows('audit_logs')).toMatchObject([
      { resource_id: OTHER, changes: { basis: 'WELFARE_GRANT' } },
    ]);
  });

  it('shows nothing when the audit row cannot be written', async () => {
    const w = holding(WELFARE);
    (w.db.audit_logs as { create: () => unknown }).create = () =>
      Promise.reject(new Error('down'));
    const res = await (await over(w)).get(`${CARE}/${TAUGHT}/indicators`);
    expect(res.status).toBe(500);
    expect(res.body.data).toBeUndefined();
  });

  it('refuses an untaught, a foreign and an unknown learner alike, with no audit', async () => {
    const w = holding(TEACHER);
    const http = await over(w);
    const answers = [];
    for (const id of [OTHER, AWAY, '50000000-0000-4000-8000-000000000099']) {
      const res = await http.get(`${TEACH}/${id}/indicators`);
      answers.push([res.status, res.body.message]);
    }
    expect(new Set(answers.map(String)).size).toBe(1);
    expect(answers[0][0]).toBe(404);
    expect(w.rows('audit_logs')).toEqual([]);
  });

  it('refuses while the collection is withdrawn', async () => {
    const w = holding(WELFARE);
    w.rows('analytics_collection_policy_versions')[0].state = 'WITHDRAWN';
    const res = await (await over(w)).get(`${CARE}/${TAUGHT}/indicators`);
    expect(res.status).toBe(409);
    expect(w.rows('audit_logs')).toEqual([]);
  });

  it.each(refusals(TEACHER))(
    'refuses the teacher route with %s',
    async (_n, arrange) => {
      const w = world();
      arrange(w);
      const res = await (await over(w)).get(`${TEACH}/${TAUGHT}/indicators`);
      expect([403, 404]).toContain(res.status);
    },
  );

  it.each(refusals(WELFARE))(
    'refuses the welfare route with %s',
    async (_n, arrange) => {
      const w = world();
      arrange(w);
      const res = await (await over(w)).get(`${CARE}/${TAUGHT}/indicators`);
      expect([403, 404]).toContain(res.status);
    },
  );

  it('does not let the teacher grant open the welfare route', async () => {
    const res = await (await over(holding(TEACHER))).get(CARE);
    expect(res.status).toBe(403);
  });

  it('asks the welfare holder for the second factor', async () => {
    const res = await (await over(holding(WELFARE), false)).get(CARE);
    expect(JSON.stringify(res.body)).toContain('SECURITY.STEP_UP.REQUIRED');
  });

  it('refuses a support session', async () => {
    const http = await over(holding(WELFARE), true, {
      actorSub: '30000000-0000-4000-8000-000000000009',
    });
    expect([403, 404]).toContain((await http.get(CARE)).status);
  });
});
