import request from 'supertest';
import { SCHOOL, SIBLING_SCHOOL, POLICY_BODIES } from './tertiary.spec-helper';
import {
  chain,
  CLERK,
  DRAFTER,
  PROGRAMME,
  PUBLISHER,
  REGISTRAR,
  RESPONDER,
  REVIEWER_P,
  STRANGER,
  type Chain,
} from './tertiary-chain.spec-helper';

const OFFERING = {
  programme_ref: PROGRAMME,
  title: 'Test programme intake',
  audience: 'public',
  published_from: '2026-01-01T00:00:00Z',
};
const EVIDENCE = [
  {
    evidence_id: 'ev-1',
    kind: 'certificate',
    sha256: '0'.repeat(64),
    fields: {},
  },
];

let c: Chain;
beforeEach(async () => {
  c = await chain();
});
afterEach(() => c.app.close());

const post = (who: string, path: string, body: object, key?: string) => {
  const req = request(c.app.getHttpServer())
    .post(`/tertiary/${path}`)
    .set('x-person', who);
  if (key) void req.set('Idempotency-Key', key);
  return req.send({ organization_id: SCHOOL, ...body });
};
const get = (who: string, path: string, query: object = {}) =>
  request(c.app.getHttpServer())
    .get(`/tertiary/${path}`)
    .set('x-person', who)
    .query({ organization_id: SCHOOL, ...query });

let n = 0;
const intent = () => `intent-${++n}`;

interface Draft {
  id: string;
  version: number;
}

async function draft(
  kind: 'policy' | 'offering',
  body: object,
  who = DRAFTER,
): Promise<Draft> {
  const res = await post(who, `${kind}-drafts`, {
    intent_id: intent(),
    ...body,
  }).expect(201);
  return res.body;
}
const publish = (
  kind: 'policy' | 'offering',
  d: Draft,
  who = PUBLISHER,
  key = intent(),
) =>
  post(
    who,
    `${kind}-drafts/${d.id}/publication`,
    { intent_id: key, draft_version: d.version },
    key,
  );

async function publishPolicy(kind: keyof typeof POLICY_BODIES) {
  const d = await draft('policy', {
    policy_kind: kind,
    body: POLICY_BODIES[kind],
  });
  return (await publish('policy', d).expect(201)).body.result_id as string;
}

/** Empty school up to a published offering. */
async function published() {
  await publishPolicy('qualification');
  const criteria = await publishPolicy('programme');
  await publishPolicy('fee');
  await publishPolicy('accommodation');
  await publishPolicy('admission_number_format');
  const d = await draft('offering', OFFERING);
  const offering = (await publish('offering', d).expect(201)).body.result_id;
  return { criteria, offering: offering as string };
}
const application = (offering: string) => ({
  offering_id: offering,
  applicant_ref: c.learner,
  evidence: EVIDENCE,
  intent_id: intent(),
});
const decisionBody = (criteria: string) => ({
  base_version: 1,
  outcome: 'OFFER',
  reason: 'Meets the published criteria',
  criteria_version_id: criteria,
  reviewed_evidence_ids: ['ev-1'],
  intent_id: intent(),
});
const answerBody = () => ({
  applicant_ref: c.learner,
  response: 'ACCEPT',
  offer_version: 1,
  intent_id: intent(),
});

it('J094-AC1 stored grants alone carry an empty school to an enrolled student', async () => {
  const { criteria, offering } = await published();
  const listed = await get(CLERK, 'programme-offerings').expect(200);
  expect(listed.body.data).toMatchObject([{ id: offering }]);
  const people = await get(CLERK, 'applicants').expect(200);
  expect(people.body.data).toMatchObject([{ id: c.learner }]);
  const app = await post(CLERK, 'applications', application(offering)).expect(
    201,
  );
  const id = app.body.id as string;
  await get(REVIEWER_P, `applications/${id}/packet`).expect(200);
  const decision = await post(
    REVIEWER_P,
    `applications/${id}/decisions`,
    decisionBody(criteria),
  ).expect(201);
  expect(
    (await get(RESPONDER, `admissions/cases/${id}`).expect(200)).body,
  ).toMatchObject({ id, status: 'OFFERED', applicant_ref: c.learner });
  await get(RESPONDER, 'admissions/cases').expect(200);
  await post(
    RESPONDER,
    `offers/${decision.body.id}/responses`,
    answerBody(),
  ).expect(201);
  const enrolled = await post(REGISTRAR, 'enrolments', {
    case_id: id,
    learner_ref: c.learner,
    intent_id: intent(),
  }).expect(201);
  expect(enrolled.body).toMatchObject({ identifier_pending: false });
  await get(
    REGISTRAR,
    `admissions/enrolments/${enrolled.body.id}/admission-identifier`,
  ).expect(200);
  expect(c.w.db.rows('student_program_enrollments')).toHaveLength(1);
});

describe('second person', () => {
  const policy = { policy_kind: 'fee', body: POLICY_BODIES.fee };

  it.each([
    ['policies', { policy_kind: 'fee', body: POLICY_BODIES.fee }],
    ['programme-offerings', OFFERING],
  ])(
    'the one-person route %s refuses, writes nothing and names the new one',
    async (path, body) => {
      const key = intent();
      const res = await post(
        PUBLISHER,
        path,
        { ...body, intent_id: key },
        key,
      ).expect(409);
      expect(JSON.stringify(res.body)).toContain('/publication');
      expect(c.w.db.rows('tertiary_policy_versions')).toHaveLength(0);
      expect(c.w.db.rows('tertiary_programme_offerings')).toHaveLength(0);
    },
  );

  it('an author never publishes the own draft, also an earlier editor', async () => {
    const first = await draft('policy', policy, DRAFTER);
    await publish('policy', first, DRAFTER).expect(403);
    const second = await draft('policy', policy, PUBLISHER);
    await publish('policy', second, PUBLISHER).expect(403);
    await publish('policy', second, DRAFTER).expect(403);
    expect(c.w.db.rows('tertiary_policy_versions')).toHaveLength(0);
  });

  it('publishes only the newest draft, in the version that was read, once', async () => {
    const old = await draft('policy', policy);
    const newest = await draft('policy', policy);
    await publish('policy', old).expect(409);
    await publish('policy', { ...newest, version: 1 }).expect(409);
    await publish('policy', newest).expect(201);
    await publish('policy', newest).expect(409);
    expect(c.w.db.rows('tertiary_policy_versions')).toHaveLength(1);
  });

  it('keeps one intent for one person, school, act and content without the header', async () => {
    const body = { ...policy, intent_id: 'same' };
    const a = await post(DRAFTER, 'policy-drafts', body).expect(201);
    const b = await post(DRAFTER, 'policy-drafts', body).expect(201);
    expect(b.body.id).toBe(a.body.id);
    await post(PUBLISHER, 'policy-drafts', body).expect(409);
    await post(DRAFTER, 'policy-drafts', {
      ...body,
      body: { authority: 'x', version_label: 'y' },
    }).expect(409);
    await publish('policy', a.body, PUBLISHER, 'same').expect(409);
    const done = await publish('policy', a.body, PUBLISHER, 'act').expect(201);
    const again = await post(
      PUBLISHER,
      `policy-drafts/${a.body.id}/publication`,
      { intent_id: 'act', draft_version: 1 },
    ).expect(201);
    expect(again.body.result_id).toBe(done.body.result_id);
    await post(DRAFTER, 'policy-drafts', { ...body, intent_id: 'act' }).expect(
      409,
    );
  });

  it('the withdraw act stores its intent', async () => {
    const d = await draft('offering', OFFERING);
    const id = (await publish('offering', d).expect(201)).body.result_id;
    await post(PUBLISHER, `programme-offerings/${id}/withdraw`, {
      intent_id: 'end',
    }).expect(200);
    await post(DRAFTER, `programme-offerings/${id}/withdraw`, {
      intent_id: 'end',
    }).expect(409);
    expect(c.w.db.rows('tertiary_publication_acts')).toHaveLength(2);
  });

  it('refuses an offering for a programme the school does not run', async () => {
    await post(DRAFTER, 'offering-drafts', {
      ...OFFERING,
      programme_ref: STRANGER,
      intent_id: intent(),
    }).expect(404);
  });
});

it('an application is only for one of the school people, never the sender', async () => {
  const { offering } = await published();
  await post(CLERK, 'applications', {
    ...application(offering),
    applicant_ref: STRANGER,
  }).expect(409);
  c.state.grants.set(c.applicantUser, new Set(['tertiary.application.submit']));
  await post(c.applicantUser, 'applications', application(offering)).expect(
    403,
  );
  expect(c.w.db.rows('tertiary_admission_cases')).toHaveLength(0);
});

interface Write {
  name: string;
  who: string;
  /** Duties that ask no second factor cannot miss one. */
  stepUp: boolean;
  status: number;
  prepare: () => Promise<{ path: string; body: object }>;
}

async function decided() {
  const p = await published();
  const app = await post(CLERK, 'applications', application(p.offering));
  const id = app.body.id as string;
  const decision = await post(
    REVIEWER_P,
    `applications/${id}/decisions`,
    decisionBody(p.criteria),
  ).expect(201);
  return { id, decision: decision.body.id as string };
}

const writes: Write[] = [
  {
    name: 'policy draft',
    who: DRAFTER,
    stepUp: true,
    status: 201,
    prepare: async () => ({
      path: 'policy-drafts',
      body: { policy_kind: 'fee', body: POLICY_BODIES.fee, intent_id: 'w' },
    }),
  },
  {
    name: 'policy publication',
    who: PUBLISHER,
    stepUp: true,
    status: 201,
    prepare: async () => {
      const d = await draft('policy', {
        policy_kind: 'fee',
        body: POLICY_BODIES.fee,
      });
      return {
        path: `policy-drafts/${d.id}/publication`,
        body: { intent_id: 'w', draft_version: d.version },
      };
    },
  },
  {
    name: 'offering draft',
    who: DRAFTER,
    stepUp: true,
    status: 201,
    prepare: async () => ({
      path: 'offering-drafts',
      body: { ...OFFERING, intent_id: 'w' },
    }),
  },
  {
    name: 'offering publication',
    who: PUBLISHER,
    stepUp: true,
    status: 201,
    prepare: async () => {
      const d = await draft('offering', OFFERING);
      return {
        path: `offering-drafts/${d.id}/publication`,
        body: { intent_id: 'w', draft_version: d.version },
      };
    },
  },
  {
    name: 'application',
    who: CLERK,
    stepUp: true,
    status: 201,
    prepare: async () => {
      const { offering } = await published();
      return { path: 'applications', body: application(offering) };
    },
  },
  {
    name: 'decision',
    who: REVIEWER_P,
    stepUp: false,
    status: 201,
    prepare: async () => {
      const p = await published();
      const app = await post(CLERK, 'applications', application(p.offering));
      return {
        path: `applications/${app.body.id}/decisions`,
        body: decisionBody(p.criteria),
      };
    },
  },
  {
    name: 'offer answer',
    who: RESPONDER,
    stepUp: true,
    status: 201,
    prepare: async () => {
      const { decision } = await decided();
      return { path: `offers/${decision}/responses`, body: answerBody() };
    },
  },
  {
    name: 'enrolment',
    who: REGISTRAR,
    stepUp: true,
    status: 201,
    prepare: async () => {
      const { id, decision } = await decided();
      await post(
        RESPONDER,
        `offers/${decision}/responses`,
        answerBody(),
      ).expect(201);
      return {
        path: 'enrolments',
        body: { case_id: id, learner_ref: c.learner, intent_id: 'w' },
      };
    },
  },
];

describe.each(writes)('refusals: $name', (w) => {
  it('refuses every caller without a live grant and leaves the key free', async () => {
    const { path, body } = await w.prepare();
    const rows = () =>
      JSON.stringify([...c.w.db.tables].filter(([, list]) => list.length));
    const before = rows();
    const send = (who = w.who, school = SCHOOL) =>
      post(who, path, { ...body, organization_id: school }, 'w-key');
    const held = c.state.grants.get(w.who)!;
    await send(STRANGER).expect(403); // labels only, no grant
    c.state.grants.delete(w.who);
    await send().expect(403);
    c.state.grants.set(w.who, held);
    await send(w.who, SIBLING_SCHOOL).expect(404);
    c.state.tenant = SIBLING_SCHOOL;
    await send().expect(403);
    c.state.tenant = '11111111-1111-4111-8111-111111111111';
    c.state.support = true;
    await send().expect(403);
    c.state.support = false;
    if (w.stepUp) {
      c.state.proven = false;
      await send().expect(403);
      c.state.proven = true;
      c.state.expired = true;
      await send().expect(403);
      c.state.expired = false;
    }
    expect(rows()).toBe(before);
    const first = await send().expect(w.status);
    c.state.grants.delete(w.who);
    await send().expect(403); // withdrawn between two sends
    c.state.grants.set(w.who, held);
    expect((await send().expect(w.status)).body.id).toBe(first.body.id);
  });
});
