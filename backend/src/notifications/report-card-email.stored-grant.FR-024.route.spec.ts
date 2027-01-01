/**
 * features/feature-09 FR-024 (P5-36): the report-card send is decided by the
 * stored communication.message.send grant at the learner's school. The module,
 * role guard, grant reader, route guard and service are the real ones. The send
 * then stops at the publication rule: no audience publishes a grade to a
 * guardian yet, so nothing is rendered, queued or mailed.
 */
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ReportCardEmailModule } from './report-card-email.module';

const STUDENT = '40000000-0000-4000-8000-000000000001';
const TERM = '50000000-0000-4000-8000-000000000001';
const SEND = 'communication.message.send';
const GUARDIAN = 'guardian@example.org';

function world(studentSchool = SCHOOL): GrantWorld {
  return grantWorld({
    students: [
      {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: studentSchool,
        deleted_at: null,
        first_name: 'Test',
        last_name: 'Learner',
        guardian_email: GUARDIAN,
      },
    ],
    terms: [{ id: TERM, tenant_id: TENANT }],
    student_guardians: [],
    report_card_email_log: [],
  });
}

async function send(w: GrantWorld, user: Row = {}) {
  const app = await moduleOver(w, [ReportCardEmailModule], user);
  const res = await request(app.getHttpServer() as App)
    .post('/notifications/send-report-card')
    .send({ studentId: STUDENT, termId: TERM, recipientEmail: GUARDIAN });
  await app.close();
  expect(w.rows('report_card_email_log')).toEqual([]);
  return res;
}

const body = (res: { body: unknown }) => JSON.stringify(res.body);
/** The grant passed and the request reached the publication rule. */
const REACHED = /not published to learners/;

describe('FR-024 report-card send under the stored grant', () => {
  it('lets a holder of only the named grant through to the publication rule', async () => {
    const w = world();
    // No staff row and no teaching assignment: the grant alone admits.
    w.named(SEND);
    expect(body(await send(w))).toMatch(REACHED);
  });

  it.each(refusals(SEND))('refuses %s', async (_name, prepare) => {
    const w = world();
    prepare(w);
    const res = await send(w);
    expect([403, 404]).toContain(res.status);
    expect(body(res)).not.toMatch(REACHED);
  });

  it("does not find another school's learner", async () => {
    const w = world(SIBLING);
    w.named(SEND);
    expect((await send(w)).status).toBe(404);
  });

  it('refuses a support session', async () => {
    const w = world();
    w.named(SEND);
    const res = await send(w, {
      actorSub: '90000000-0000-4000-8000-000000000001',
      impersonationSessionId: 'support-1',
    });
    expect(res.status).toBe(403);
    expect(body(res)).not.toMatch(REACHED);
  });

  it('refuses a grant that needs a second factor the session has not passed', async () => {
    const w = world();
    w.named(SEND, { mfa_condition: 'REQUIRED' });
    const res = await send(w);
    expect(res.status).toBe(403);
    expect(body(res)).not.toMatch(REACHED);
  });

  it("refuses a caller whose session belongs to another tenant's person", async () => {
    const w = world();
    w.named(SEND);
    const res = await send(w, { sub: PERSON, tenant_id: OTHER_TENANT });
    expect([403, 404]).toContain(res.status);
    expect(body(res)).not.toMatch(REACHED);
  });
});
