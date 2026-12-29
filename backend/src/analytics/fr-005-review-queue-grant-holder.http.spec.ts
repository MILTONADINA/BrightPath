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

const cue = (id: string, organization_id: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id,
  student_id: '50000000-0000-4000-8000-000000000001',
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

const world = () =>
  grantWorld({
    support_cues: [
      cue(CUE, SCHOOL),
      cue('40000000-0000-4000-8000-000000000002', SIBLING),
    ],
  });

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
});
