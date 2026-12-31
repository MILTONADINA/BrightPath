/**
 * P5-42: a person who holds ONLY a stored school grant (no role row) reaches the
 * LMS lifecycle routes through the real RolesGuard. Only the sign-in is stubbed.
 */
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  lifecycleApp,
  OUTSIDERS,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from './lms-lifecycle-routes.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

let t: Awaited<ReturnType<typeof lifecycleApp>>;
beforeEach(async () => {
  t = await lifecycleApp({ realRolesGuard: true });
  // The holder has access_grants rows and no user_roles row.
  const labels = t.w.db.user_roles.rows;
  labels.splice(
    0,
    labels.length,
    ...labels.filter((r) => r.user_id !== PERSON),
  );
  // Their staff membership is a stored role grant, as hiring writes it.
  t.w.seed({
    role: 'teacher',
    principal_id: PERSON,
    operations: ['BP-TEACHING-001'],
    effective_to: null,
  });
});
afterEach(async () => {
  await t.app.close();
  jest.restoreAllMocks();
});

const uuid = '00000000-0000-4000-8000-000000000001';
const policy = {
  schoolId: SCHOOL,
  intentId: uuid,
  baseVersion: 0,
  requestedBy: OTHER,
  reason: 'School review',
  evidenceRef: 'evidence-1',
  provenanceRef: 'provenance-1',
  effectiveFrom: '2026-01-01T00:00:00Z',
  effectiveUntil: '2099-01-01T00:00:00Z',
  family: 'lms_accommodation',
  values: {
    purposes: [],
    projections: [],
    accommodationRules: ['rule-1'],
  },
};
const post = (body: object) =>
  request(t.app.getHttpServer()).post('/lms/access/policies').send(body);

/** A colleague with a role row stores the draft the grant holder decides. */
async function draft() {
  t.session.user = { sub: OTHER, tenant_id: TENANT };
  await post({ ...policy, stage: 'draft' }).expect(201);
  t.session.user = { sub: PERSON, tenant_id: TENANT };
}

it('FR-009.c admits the stored grant holder: publishes and reads back', async () => {
  await draft();
  const published = await post(policy).expect(201);
  expect(published.body).toMatchObject({ version: 1 });
  const read = await request(t.app.getHttpServer())
    .get('/lms/access/policies/lms_accommodation/current')
    .query({ schoolId: SCHOOL })
    .expect(200);
  expect(read.body).toMatchObject({ version: 1 });
});

it('FR-009.c refuses a person holding neither a grant nor a role', async () => {
  await draft();
  t.w.db.access_grants.rows.splice(0);
  await post(policy).expect(404);
  expect(t.tables.lms_access_policy_versions.rows).toHaveLength(0);
});

it('FR-009.c refuses a grant for another family', async () => {
  await draft();
  const rows = t.w.db.access_grants.rows;
  const own = approverOperation('lms.accommodations');
  rows.splice(
    0,
    rows.length,
    ...rows.filter((r) => !(r.operations as string[]).includes(own)),
  );
  await post(policy).expect((res) =>
    expect(res.status).toBeGreaterThanOrEqual(403),
  );
  expect(t.tables.lms_access_policy_versions.rows).toHaveLength(0);
});

it('FR-009.c refuses another school, another tenant and a support session', async () => {
  await draft();
  await post({ ...policy, schoolId: SIBLING }).expect(404);
  for (const [, user] of OUTSIDERS) {
    t.session.user = user;
    const answer = await post(policy);
    expect([403, 404]).toContain(answer.status);
  }
  expect(t.tables.lms_access_policy_versions.rows).toHaveLength(0);
});
