/**
 * FR-009.c (features/feature-66): the second person of an access decision is
 * the signed-in author of a stored draft, never a request field. HTTP-level,
 * through the real controller, pipe and services over in-memory tables.
 *
 * ROLE-LABEL CASES: the drafter's staff authority and the approver's school
 * membership are `user_roles` rows.
 */
import request from 'supertest';
import {
  lifecycleApp,
  STUDENT,
  MATERIAL,
  SCHOOL,
  SIBLING,
  ADMIN,
  PERSON,
  OTHER,
  TENANT,
} from '../lms-lifecycle-routes.spec-helper';
import type { Row } from '../lms-lifecycle.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-1' }),
}));
// Not yet on the closed list: see wave-f-families.spec-helper.
jest.mock('../../approver-grants/approver-families', () =>
  jest
    .requireActual<typeof import('../../wiring/wave-f-families.spec-helper')>(
      '../../wiring/wave-f-families.spec-helper',
    )
    .familiesWith('lms.transfer_limits', 'lms.media_representations'),
);

/** PERSON is the named approver; ADMIN is a teacher who drafts. */
const DRAFTER = ADMIN;
const APPROVER = PERSON;
const intent = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const decision = {
  schoolId: SCHOOL,
  intentId: intent(1),
  baseVersion: 2,
  reason: 'School decision',
  evidenceRef: 'evidence-1',
  provenanceRef: 'source-1',
  effectiveFrom: '2026-01-01T00:00:00.000Z',
  effectiveUntil: '2099-01-01T00:00:00.000Z',
};
const policy = {
  ...decision,
  family: 'lms_guardian_material',
  values: {
    purposes: ['learning_content'],
    projections: ['summary'],
    accommodationRules: [],
  },
};
const guardian = (guardianUserId: string) => ({
  ...decision,
  baseVersion: 0,
  state: 'revoked',
  target: {
    materialId: MATERIAL,
    studentId: STUDENT,
    guardianUserId,
    purpose: 'learning_content',
    projection: 'summary',
    publicationVersion: 1,
    releaseProfileVersion: 'profile-1',
  },
});
const accommodation = {
  ...decision,
  baseVersion: 0,
  state: 'approved',
  target: {
    studentId: STUDENT,
    rule: 'school-rule-1',
    evidenceState: 'clear',
    evidence: { source: 'school-evidence-1' },
  },
};
const POLICIES = '/lms/access/policies';

let t: Awaited<ReturnType<typeof lifecycleApp>>;
beforeEach(async () => {
  t = await lifecycleApp();
  t.seed();
  for (const row of t.w.db.user_roles.rows)
    if (row.user_id === DRAFTER) row.role = 'teacher';
});
afterEach(async () => {
  await t.app.close();
  jest.restoreAllMocks();
});

const signIn = (person: string) => {
  t.session.user = { sub: person, tenant_id: TENANT };
};
const post = (path: string, body: object) =>
  request(t.app.getHttpServer()).post(path).send(body);
/** Versions published by these requests: the seed stops at 9. */
const published = () =>
  t.tables.lms_access_policy_versions.rows.filter(
    (row) => row.intent_id !== undefined,
  );
const drafts = () => t.tables.lms_access_drafts.rows;
async function drafted(body: object = policy, path = POLICIES) {
  signIn(DRAFTER);
  const answer = await post(path, body).expect(201);
  signIn(APPROVER);
  return answer.body as { id: string; version: number; stage?: string };
}

it('requester sentinel: one approver naming another person publishes nothing', async () => {
  const answer = await post(POLICIES, { ...policy, requestedBy: OTHER });
  expect(answer.status).toBe(400);
  expect(published()).toHaveLength(0);
});

it('draft sentinel: a first request stores a draft of the signed-in person and publishes nothing', async () => {
  signIn(DRAFTER);
  const answer = await post(POLICIES, policy).expect(201);
  expect(answer.body).toMatchObject({ version: 3, stage: 'draft' });
  expect(published()).toHaveLength(0);
  expect(drafts()).toEqual([
    expect.objectContaining({
      id: answer.body.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      operation_id: 'lms.access.policy.publish',
      drafter_id: DRAFTER,
    }),
  ]);
});

it('two-person sentinel: the named approver publishes the draft and the row names both', async () => {
  const draft = await drafted();
  const answer = await post(POLICIES, { ...policy, draftId: draft.id }).expect(
    201,
  );
  expect(answer.body).toMatchObject({ version: 3 });
  expect(answer.body.stage).toBeUndefined();
  expect(published()).toEqual([
    expect.objectContaining({ actor_id: APPROVER, requested_by: DRAFTER }),
  ]);
});

it('replay: the drafter and the approver each get the same receipt again', async () => {
  const draft = await drafted();
  signIn(DRAFTER);
  const again = await post(POLICIES, policy).expect(201);
  expect(again.body.id).toBe(draft.id);
  expect(drafts()).toHaveLength(1);
  signIn(APPROVER);
  const first = await post(POLICIES, { ...policy, draftId: draft.id });
  const second = await post(POLICIES, { ...policy, draftId: draft.id });
  expect(second.body).toEqual(first.body);
  expect(published()).toHaveLength(1);
});

it('self sentinel: a drafter cannot publish their own draft', async () => {
  signIn(APPROVER);
  for (const row of t.w.db.user_roles.rows)
    if (row.user_id === APPROVER) row.role = 'teacher';
  const own = await post(POLICIES, policy).expect(201);
  const answer = await post(POLICIES, { ...policy, draftId: own.body.id });
  expect(answer.status).toBe(403);
  expect(answer.body.code).toBe('LMS.ACCESS.SELF_APPROVAL_DENIED');
  expect(published()).toHaveLength(0);
});

it('content sentinel: the approver publishes exactly the drafted content, once', async () => {
  const draft = await drafted();
  for (const changed of [
    { reason: 'Another reason' },
    { intentId: intent(2) },
    { baseVersion: 1 },
    { values: { ...policy.values, projections: ['summary', 'content'] } },
  ]) {
    const answer = await post(POLICIES, {
      ...policy,
      ...changed,
      draftId: draft.id,
    });
    expect(answer.status).toBe(409);
    expect(answer.body.code).toBe('LMS.ACCESS.INTENT_CONFLICT');
  }
  expect(published()).toHaveLength(0);
});

it('scope sentinel: a draft of another school, tenant or operation is not found', async () => {
  const draft = await drafted();
  const stored = drafts()[0];
  for (const changed of [
    { organization_id: SIBLING },
    { tenant_id: '10000000-0000-4000-8000-000000000009' },
    { operation_id: 'lms.access.guardian.decide' },
  ]) {
    const original = { ...stored };
    Object.assign(stored, changed);
    await post(POLICIES, { ...policy, draftId: draft.id }).expect(404);
    Object.assign(stored, original);
  }
  expect(published()).toHaveLength(0);
});

it('staff sentinel: only current staff of the school draft, and stay staff to be published', async () => {
  signIn(OTHER);
  const refused = await post(POLICIES, policy);
  expect(refused.status).toBe(409);
  expect(refused.body.code).toBe('LMS.ACCESS.DRAFTER_NOT_FOUND');
  expect(drafts()).toHaveLength(0);
  const draft = await drafted();
  for (const row of t.w.db.user_roles.rows)
    if (row.user_id === DRAFTER) row.role = 'student';
  const later = await post(POLICIES, { ...policy, draftId: draft.id });
  expect(later.status).toBe(409);
  expect(later.body.code).toBe('LMS.ACCESS.DRAFTER_NOT_FOUND');
  expect(published()).toHaveLength(0);
});

it('approver sentinel: a person who is not named learns nothing about a draft', async () => {
  const draft = await drafted();
  signIn(OTHER);
  // A real draft, wrong content and an unknown id all get the same refusal.
  for (const probe of [
    { draftId: draft.id },
    { draftId: draft.id, reason: 'Guessed' },
    { draftId: intent(9) },
  ]) {
    const answer = await post(POLICIES, { ...policy, ...probe });
    expect(answer.status).toBe(403);
    expect(answer.body.code).toBe('APPROVER_NOT_NAMED');
  }
  expect(published()).toHaveLength(0);
});

it.each([
  ['guardian', '/lms/access/guardian-decisions', guardian(DRAFTER)],
  ['learner', '/lms/access/guardian-decisions', guardian(OTHER)],
  ['learner', '/lms/access/accommodation-decisions', accommodation],
])(
  'subject sentinel: the %s of a decision cannot draft it (%s)',
  async (role, path, body) => {
    if (role === 'learner')
      t.tables.students.rows.push({
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
        profile_id: DRAFTER,
      });
    signIn(DRAFTER);
    const answer = await post(path, body);
    expect(answer.status).toBe(403);
    expect(answer.body.code).toBe('LMS.ACCESS.SELF_APPROVAL_DENIED');
    expect(drafts()).toHaveLength(0);
  },
);

it.each([
  [
    '/lms/access/guardian-decisions',
    guardian(OTHER),
    'lms.access.guardian.decide',
  ],
  [
    '/lms/access/accommodation-decisions',
    accommodation,
    'lms.access.accommodation.decide',
  ],
])(
  'draft sentinel: %s also drafts first and takes no requester field',
  async (path, body, operation) => {
    await post(path, { ...body, requestedBy: OTHER }).expect(400);
    const draft = await drafted(body, path);
    expect(draft).toMatchObject({ version: 1, stage: 'draft' });
    expect(drafts()).toEqual([
      expect.objectContaining({
        operation_id: operation,
        drafter_id: DRAFTER,
      }),
    ]);
    expect(t.tables.lms_accommodation_decisions.rows).toHaveLength(4);
    expect(t.tables.lms_guardian_grant_decisions.rows).toHaveLength(4);
  },
);

it('admission sentinel: a release that does not admit the operation stores no draft', async () => {
  t.admitted.value = false;
  signIn(DRAFTER);
  const answer = await post(POLICIES, policy);
  expect(answer.status).toBe(409);
  expect(answer.body.code).toBe('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
  expect(drafts()).toHaveLength(0);
});

it('impersonation and sibling school cannot draft', async () => {
  t.session.user = { sub: DRAFTER, tenant_id: TENANT, actorSub: OTHER };
  const impersonated = await post(POLICIES, policy);
  expect([403, 404]).toContain(impersonated.status);
  signIn(DRAFTER);
  await post(POLICIES, { ...policy, schoolId: SIBLING }).expect(404);
  expect(drafts()).toHaveLength(0);
});

describe('feature-30 FR-034: the guardian subject in any letter case', () => {
  /** The seeded ids hold no letters, so the approver is respelled with some. */
  const LETTERED = '3000000a-0000-4000-8000-00000000000b';
  beforeEach(() => {
    const respell = Object.values(t.w.db).flatMap(
      (table: unknown) => (table as { rows?: Row[] }).rows ?? [],
    );
    for (const row of respell)
      for (const [name, value] of Object.entries(row))
        if (value === APPROVER) row[name] = LETTERED;
  });
  const own = () => guardian(LETTERED.toUpperCase());

  it('self sentinel: a drafter cannot name themself', async () => {
    for (const row of t.w.db.user_roles.rows)
      if (row.user_id === LETTERED) row.role = 'teacher';
    signIn(LETTERED);
    const answer = await post('/lms/access/guardian-decisions', own());
    expect(answer.status).toBe(403);
    expect(answer.body.code).toBe('LMS.ACCESS.SELF_APPROVAL_DENIED');
    expect(drafts()).toHaveLength(0);
  });

  it('self sentinel: an approver cannot publish a grant to themself', async () => {
    signIn(DRAFTER);
    const draft = await post('/lms/access/guardian-decisions', own());
    expect(draft.status).toBe(201);
    signIn(LETTERED);
    const answer = await post('/lms/access/guardian-decisions', {
      ...own(),
      draftId: (draft.body as { id: string }).id,
    });
    expect(answer.status).toBe(403);
    expect(answer.body.code).toBe('LMS.ACCESS.SELF_APPROVAL_DENIED');
    expect(
      t.tables.lms_guardian_grant_decisions.rows.filter(
        (row) => row.intent_id !== undefined,
      ),
    ).toHaveLength(0);
  });
});
