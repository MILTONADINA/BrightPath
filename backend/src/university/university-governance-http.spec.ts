import request = require('supertest');
import { type INestApplication } from '@nestjs/common';
import {
  ids,
  lifecycleApp,
  registrationValues,
} from './university-lifecycles-http.spec-helper';
import { values as researchValues } from './examination-policies/policy-test.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchDecisionsController } from './university-research-decisions.controller';
import { UniversityQualificationPoliciesController } from './university-qualification-policies.controller';
import { UniversityQualificationFactsController } from './university-qualification-facts.controller';
import {
  BFF_TEST_HEADERS,
  signedReleaseGate,
  type SignedReleaseGate,
} from '../boarding/release-gate.spec-helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-one' }),
}));

// The BFF cookie intake is outside this spec: one test header stands in for it.
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (request: {
    headers: Record<string, string | undefined>;
  }) => request.headers['x-test-channel'] === 'bff',
}));

const CONTROLLERS = [
  UniversityResearchDecisionsController,
  UniversityQualificationPoliciesController,
  UniversityQualificationFactsController,
];
const PANELS = '/university/governance/research-decisions';
const FAMILY = 'staff_research_qualification';
const QUALIFICATIONS = `/university/governance/qualifications/${FAMILY}`;
const start = new Date('2030-01-01T00:00:00Z');
const subject = '50000000-0000-4000-8000-000000000001';
const staffId = '60000000-0000-4000-8000-000000000001';
const projectId = '70000000-0000-4000-8000-000000000001';
let app: INestApplication;

beforeEach(() =>
  jest
    .useFakeTimers({
      doNotFake: [
        'nextTick',
        'setImmediate',
        'setTimeout',
        'clearTimeout',
        'performance',
      ],
    })
    .setSystemTime(start),
);
afterEach(async () => {
  if (app) await app.close();
  jest.useRealTimers();
});

async function harness(release = false, gate?: SignedReleaseGate) {
  const f = await lifecycleApp(release, CONTROLLERS, false, gate);
  app = f.app;
  const scope = { tenant_id: ids.tenant, organization_id: ids.school };
  f.db.tables.profiles.push({
    id: subject,
    tenant_id: ids.tenant,
    status: 'active',
    archived_at: null,
  });
  // Appended: the named approvers must stay members of the school (FR-022).
  f.db.tables.user_roles.push({ id: 'member-one', user_id: subject, ...scope });
  f.db.tables.staff = [
    {
      id: staffId,
      user_id: subject,
      deleted_at: null,
      employment_status: 'active',
      ...scope,
    },
  ];
  f.db.tables.research_projects = [
    {
      id: projectId,
      tenant_id: ids.tenant,
      student_program_enrollments: {
        tenant_id: ids.tenant,
        programs: { ...scope },
      },
    },
  ];
  return f;
}
const server = () => app.getHttpServer();

function panelBody(action: 'appoint' | 'issue', intent: string) {
  return {
    organization_id: ids.school,
    subject_user_id: subject,
    intent_id: intent,
    reason: 'Institution recorded its decision',
    evidence: 'Independent review record',
    provenance: 'Institution register, item 1',
    valid_from: '2030-01-02T00:00:00Z',
    valid_to: '2031-01-01T00:00:00Z',
    ...(action === 'appoint'
      ? { project_id: projectId }
      : { capability: 'research.ethics.approve' }),
  };
}

it.each([
  ['appoint', 'appointments', 'endings', 'university.research_panels'],
  [
    'issue',
    'capability-issues',
    'capability-revocations',
    'university.research_capabilities',
  ],
] as const)(
  'research %s: named approver only, self refused, exact record retained, every route isolates tenant and school',
  async (action, create, close, family) => {
    const f = await harness();
    const body = panelBody(action, '80000000-0000-4000-8000-000000000001');
    const absent = await request(server())
      .post(`${PANELS}/${create}`)
      .set('x-test-actor', ids.publisher)
      .send(body)
      .expect(403);
    expect(absent.body).toMatchObject({
      code: 'APPROVER_NOT_NAMED_YET',
      next_action: 'invite_and_name_approver',
      family,
    });
    f.db.nominate(family);
    f.db.nominate(family, subject);
    const other = await request(server())
      .post(`${PANELS}/${create}`)
      .send(body)
      .expect(403);
    expect(other.body.code).toBe('APPROVER_NOT_NAMED');
    const self = await request(server())
      .post(`${PANELS}/${create}`)
      .set('x-test-actor', subject)
      .send(body)
      .expect(403);
    expect(self.body.code).toBe('RESEARCH_GOVERNANCE_SELF_DECISION');
    const made = await request(server())
      .post(`${PANELS}/${create}`)
      .set('x-test-actor', ids.publisher)
      .send(body)
      .expect(200);
    expect(made.body).toMatchObject({ action, subject_user_id: subject });
    expect(
      routeResponseMismatches(
        UniversityResearchDecisionsController,
        action === 'appoint' ? 'appoint' : 'issue',
        made.body,
      ),
    ).toEqual([]);

    jest.setSystemTime(new Date('2030-01-03T00:00:00Z'));
    const query = {
      organization_id: ids.school,
      resource_id: made.body.resource_id,
      action,
    };
    const exact = `${PANELS}/versions/${made.body.id}`;
    const current = await request(server())
      .get(`${PANELS}/current`)
      .set('x-test-actor', ids.publisher)
      .query(query)
      .expect(200);
    expect(current.body).toEqual(made.body);
    const ending = {
      ...body,
      intent_id: '80000000-0000-4000-8000-000000000002',
      supersedes_id: made.body.id,
      valid_from: '2030-01-04T00:00:00Z',
    };
    await request(server())
      .post(`${PANELS}/${create}`)
      .set('x-test-tenant', ids.foreign)
      .set('x-test-actor', ids.publisher)
      .send(body)
      .expect(403);
    await request(server())
      .post(`${PANELS}/${close}`)
      .set('x-test-tenant', ids.foreign)
      .set('x-test-actor', ids.publisher)
      .send(ending)
      .expect(403);
    await request(server())
      .post(`${PANELS}/${close}`)
      .set('x-test-actor', ids.publisher)
      .send({ ...ending, organization_id: ids.sibling })
      .expect(403);
    for (const path of [`${PANELS}/current`, exact]) {
      const q = path === exact ? { organization_id: ids.school } : query;
      await request(server())
        .get(path)
        .set('x-test-tenant', ids.foreign)
        .set('x-test-actor', ids.publisher)
        .query(q)
        .expect(403);
      await request(server())
        .get(path)
        .set('x-test-actor', ids.publisher)
        .query({ ...q, organization_id: ids.sibling })
        .expect(403);
    }
    await request(server())
      .post(`${PANELS}/${close}`)
      .set('x-test-actor', ids.publisher)
      .send(ending)
      .expect(200);
    jest.setSystemTime(new Date('2030-01-05T00:00:00Z'));
    await request(server())
      .get(`${PANELS}/current`)
      .set('x-test-actor', ids.publisher)
      .query(query)
      .expect(404);
    // Work in flight: the recorded decision is not rewritten by the ending.
    const retained = await request(server())
      .get(exact)
      .set('x-test-actor', subject)
      .query({ organization_id: ids.school })
      .expect(200);
    expect(retained.body).toEqual(made.body);
    expect(f.db.tables.research_governance_decisions).toHaveLength(2);
    expect(f.db.tables.research_governance_decisions[0]).toMatchObject({
      tenant_id: ids.tenant,
      organization_id: ids.school,
      actor_id: ids.publisher,
    });
  },
);

const evidence = [
  { reference: 'document-1', version: '1', recorded_from: 'register' },
];
function policyBody(version: number, supersedes: string | null, at: string) {
  return {
    organization_id: ids.school,
    programme_id: ids.programme,
    version,
    supersedes_id: supersedes,
    codes: ['institution-code'],
    effective_from: at,
    effective_to: '2031-01-01T00:00:00Z',
    reason: 'Reviewed institutional policy',
    evidence,
    intent_id: `policy-${version}`,
  };
}

/** The other named approver's draft of this body; returns its publication. */
async function drafted(body: ReturnType<typeof policyBody>) {
  const draft = await request(server())
    .post(`${QUALIFICATIONS}/policies/drafts`)
    .set('x-test-actor', ids.author)
    .send(body)
    .expect(200);
  expect(
    routeResponseMismatches(
      UniversityQualificationPoliciesController,
      'draft',
      draft.body,
    ),
  ).toEqual([]);
  return { ...body, draft_id: String(draft.body.id) };
}

it('qualifications: named approver only, self refused, evidence stays on its policy version, every route isolates tenant and school', async () => {
  const f = await harness();
  const first = policyBody(1, null, '2030-01-01T00:00:00Z');
  const absent = await request(server())
    .post(`${QUALIFICATIONS}/policies`)
    .set('x-test-actor', ids.publisher)
    .send({ ...first, draft_id: ids.programme })
    .expect(403);
  expect(absent.body).toMatchObject({
    code: 'APPROVER_NOT_NAMED_YET',
    next_action: 'invite_and_name_approver',
    family: `${FAMILY}.policy`,
  });
  for (const suffix of ['.policy', '.read', ''])
    f.db.nominate(`${FAMILY}${suffix}`);
  f.db.nominate(FAMILY, subject);
  const other = await request(server())
    .post(`${QUALIFICATIONS}/policies`)
    .send({ ...first, draft_id: ids.programme })
    .expect(403);
  expect(other.body.code).toBe('APPROVER_NOT_NAMED');
  // Nobody publishes their own item: a second named approver drafts.
  f.db.nominate(`${FAMILY}.policy`, ids.author);
  await request(server())
    .post(`${QUALIFICATIONS}/policies`)
    .set('x-test-actor', ids.publisher)
    .send(first)
    .expect(400);
  const firstPublication = await drafted(first);
  const own = await request(server())
    .post(`${QUALIFICATIONS}/policies`)
    .set('x-test-actor', ids.author)
    .send(firstPublication)
    .expect(422);
  expect(own.body.code).toBe('QUALIFICATION_SELF_APPROVAL_REFUSED');
  expect(f.db.tables.university_qualification_policies ?? []).toHaveLength(0);
  const v1 = await request(server())
    .post(`${QUALIFICATIONS}/policies`)
    .set('x-test-actor', ids.publisher)
    .send(firstPublication)
    .expect(200);
  const fact = {
    organization_id: ids.school,
    programme_id: ids.programme,
    subject_id: staffId,
    criterion: 'institution-code',
    purpose: 'academic',
    version: 1,
    policy_id: v1.body.id,
    state: 'accepted',
    effective_from: '2030-01-01T00:00:00Z',
    effective_to: '2030-12-01T00:00:00Z',
    reason: 'Evidence independently reviewed',
    evidence,
    details: {},
    intent_id: 'fact-1',
  };
  const self = await request(server())
    .post(`${QUALIFICATIONS}/facts`)
    .set('x-test-actor', subject)
    .send(fact)
    .expect(422);
  expect(self.body.code).toBe('QUALIFICATION_SELF_APPROVAL_REFUSED');
  const recorded = await request(server())
    .post(`${QUALIFICATIONS}/facts`)
    .set('x-test-actor', ids.publisher)
    .send(fact)
    .expect(200);
  expect(
    routeResponseMismatches(
      UniversityQualificationFactsController,
      'record',
      recorded.body,
    ),
  ).toEqual([]);
  jest.setSystemTime(new Date('2030-01-02T00:00:00Z'));
  const second = policyBody(2, v1.body.id, '2030-01-02T00:00:00Z');
  const secondPublication = await drafted(second);
  const v2 = await request(server())
    .post(`${QUALIFICATIONS}/policies`)
    .set('x-test-actor', ids.publisher)
    .send(secondPublication)
    .expect(200);
  const programme = {
    organization_id: ids.school,
    programme_id: ids.programme,
  };
  const selector = {
    ...programme,
    subject_id: staffId,
    criterion: 'institution-code',
    purpose: 'academic',
  };
  const currentPolicy = await request(server())
    .get(`${QUALIFICATIONS}/policies/current`)
    .set('x-test-actor', ids.publisher)
    .query(programme)
    .expect(200);
  expect(currentPolicy.body).toEqual(v2.body);
  const oldPolicy = `${QUALIFICATIONS}/policies/versions/${v1.body.id}`;
  const retained = await request(server())
    .get(oldPolicy)
    .set('x-test-actor', ids.publisher)
    .query(programme)
    .expect(200);
  expect(retained.body).toEqual(v1.body);
  const exactFact = `${QUALIFICATIONS}/facts/versions/${recorded.body.id}`;
  const bound = await request(server())
    .get(exactFact)
    .set('x-test-actor', ids.publisher)
    .query(programme)
    .expect(200);
  expect(bound.body.policy_id).toBe(v1.body.id);
  const current = await request(server())
    .get(`${QUALIFICATIONS}/facts/current`)
    .set('x-test-actor', ids.publisher)
    .query(selector)
    .expect(200);
  expect(
    routeResponseMismatches(
      UniversityQualificationFactsController,
      'current',
      current.body,
    ),
  ).toEqual([]);
  expect(current.body).toMatchObject({
    state: 'accepted',
    fact: { id: recorded.body.id, policy_id: v1.body.id },
  });
  const revoked = {
    ...fact,
    version: 2,
    supersedes_id: recorded.body.id,
    policy_id: v2.body.id,
    state: 'revoked',
    effective_from: '2030-01-02T00:00:00Z',
    intent_id: 'fact-2',
  };
  await request(server())
    .post(`${QUALIFICATIONS}/facts`)
    .set('x-test-tenant', ids.foreign)
    .set('x-test-actor', ids.publisher)
    .send(revoked)
    .expect(422);
  await request(server())
    .post(`${QUALIFICATIONS}/policies`)
    .set('x-test-tenant', ids.foreign)
    .set('x-test-actor', ids.publisher)
    .send({
      ...policyBody(3, v2.body.id, '2030-01-03T00:00:00Z'),
      draft_id: secondPublication.draft_id,
    })
    .expect(422);
  await request(server())
    .post(`${QUALIFICATIONS}/policies/drafts`)
    .set('x-test-tenant', ids.foreign)
    .set('x-test-actor', ids.publisher)
    .send(policyBody(3, v2.body.id, '2030-01-03T00:00:00Z'))
    .expect(422);
  for (const [path, q] of [
    [`${QUALIFICATIONS}/policies/current`, programme],
    [oldPolicy, programme],
    [`${QUALIFICATIONS}/facts/current`, selector],
    [exactFact, programme],
  ] as const) {
    await request(server())
      .get(path)
      .set('x-test-tenant', ids.foreign)
      .set('x-test-actor', ids.publisher)
      .query(q)
      .expect(422);
    await request(server())
      .get(path)
      .set('x-test-actor', ids.publisher)
      .query({ ...q, organization_id: ids.sibling })
      .expect(403);
    await request(server()).get(path).query(q).expect(403);
  }
  await request(server())
    .post(`${QUALIFICATIONS}/facts`)
    .set('x-test-actor', ids.publisher)
    .send(revoked)
    .expect(200);
  expect(f.db.tables.university_qualification_facts).toHaveLength(2);
  expect(f.db.tables.university_qualification_facts[0]).toMatchObject({
    tenant_id: ids.tenant,
    organization_id: ids.school,
    policy_id: v1.body.id,
  });
});

it.each([
  [
    'research',
    'research-policies/decision_vocabularies',
    'decision_vocabularies',
  ],
  [
    'registration',
    'registration-policies/workload',
    'tertiary.policy.workload',
  ],
] as const)(
  '%s policies: a newer publication leaves the exact earlier version readable and unchanged',
  async (kind, route, family) => {
    const f = await harness();
    f.db.nominate(family);
    const base = `/university/governance/${route}`;
    const research = kind === 'research';
    const q = research
      ? { organization_id: ids.school, programme_id: ids.programme }
      : { organization_id: ids.school, programme_key: '' };
    let head: string | null = null;
    async function publish(n: number, from: string) {
      const intent = (k: number) => `90000000-0000-4000-8000-00000000000${k}`;
      const draft = research
        ? {
            ...q,
            intent_id: intent(n * 2 - 1),
            expected_head_id: head,
            reason: 'Review',
            evidence: [{ reference: 'minutes', provenance: 'register' }],
            valid_from: from,
            valid_to: '2031-01-01T00:00:00Z',
            values: researchValues.decision_vocabularies,
          }
        : {
            ...q,
            intent_id: `draft-${n}`,
            base_id: head,
            reason: 'Review',
            evidence: ['minutes'],
            effective_from: from,
            effective_to: '2031-01-01T00:00:00Z',
            values: registrationValues.workload,
          };
      const d = await request(server())
        .post(`${base}/drafts`)
        .send(draft)
        .expect(200);
      const decision = research
        ? { ...draft, draft_id: d.body.id, intent_id: intent(n * 2) }
        : {
            ...q,
            base_id: head,
            draft_id: d.body.id,
            intent_id: `publish-${n}`,
            reason: 'Independent review',
            evidence: ['review'],
          };
      const p = await request(server())
        .post(`${base}/publications`)
        .set('x-test-actor', ids.publisher)
        .send(decision)
        .expect(200);
      head = p.body.id as string;
      return p.body as { id: string };
    }
    const first = await publish(1, '2030-01-02T00:00:00Z');
    jest.setSystemTime(new Date('2030-01-03T00:00:00Z'));
    const second = await publish(2, '2030-01-04T00:00:00Z');
    jest.setSystemTime(new Date('2030-01-05T00:00:00Z'));
    const current = await request(server())
      .get(`${base}/current`)
      .query(q)
      .expect(200);
    expect(current.body.id).toBe(second.id);
    const retained = await request(server())
      .get(`${base}/versions/${first.id}`)
      .query(q)
      .expect(200);
    expect(retained.body).toEqual(first);
  },
);

it('the real release guard refuses every panel and qualification handler before any write', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    // The authority gate decides, under a signed manifest that omits them all.
    const gate = signedReleaseGate(CONTROLLERS, ids.tenant, ids.school);
    gate.omit(...gate.bindings);
    const f = await harness(true, gate);
    const deny = jest.spyOn(f.module.get(ReleaseAuthorityGate), 'deny');
    const calls = [
      ...[
        'appointments',
        'endings',
        'capability-issues',
        'capability-revocations',
      ].map((p) => ['post', `${PANELS}/${p}`] as const),
      ['get', `${PANELS}/current`] as const,
      ['get', `${PANELS}/versions/${ids.programme}`] as const,
      ['post', `${QUALIFICATIONS}/policies/drafts`] as const,
      ['post', `${QUALIFICATIONS}/policies`] as const,
      ['get', `${QUALIFICATIONS}/policies/current`] as const,
      ['get', `${QUALIFICATIONS}/policies/versions/${ids.programme}`] as const,
      ['post', `${QUALIFICATIONS}/facts`] as const,
      ['get', `${QUALIFICATIONS}/facts/current`] as const,
      ['get', `${QUALIFICATIONS}/facts/versions/${ids.programme}`] as const,
    ];
    for (const [method, path] of calls) {
      const result = await request(server())
        [method](`/api/v1${path}`)
        .set(BFF_TEST_HEADERS)
        .send({});
      expect(result.status).toBe(503);
      expect(result.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    }
    expect(calls).toHaveLength(gate.bindings.length);
    expect(deny.mock.calls).toEqual(calls.map(() => ['NOT_ENABLED']));
    expect(f.db.tables.research_governance_decisions ?? []).toHaveLength(0);
    expect(f.db.tables.university_qualification_facts ?? []).toHaveLength(0);
    expect(f.admission.admittedOperationIds).not.toHaveBeenCalled();
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

it("another tenant's row under the same school id is never returned by an exact or current read", async () => {
  const f = await harness();
  for (const family of [
    'university.research_capabilities',
    'university.research_panels',
    `${FAMILY}.read`,
  ])
    f.db.nominate(family);
  const foreign = {
    tenant_id: ids.foreign,
    organization_id: ids.school,
    family: FAMILY,
    programme_id: ids.programme,
    version: 9,
    codes: ['foreign'],
    effective_from: new Date('2029-01-01T00:00:00Z'),
    effective_to: new Date('2031-01-01T00:00:00Z'),
  };
  const id = 'a0000000-0000-4000-8000-000000000001';
  f.db.tables.research_governance_decisions = [
    {
      id,
      tenant_id: ids.foreign,
      organization_id: ids.school,
      subject_user_id: subject,
      resource_id: id,
      action: 'issue',
      valid_from: foreign.effective_from,
      valid_to: foreign.effective_to,
    },
  ];
  f.db.tables.university_qualification_policies = [{ id, ...foreign }];
  f.db.tables.university_qualification_facts = [{ id, ...foreign }];
  const programme = {
    organization_id: ids.school,
    programme_id: ids.programme,
  };
  for (const [path, query] of [
    [`${PANELS}/versions/${id}`, { organization_id: ids.school }],
    [
      `${PANELS}/current`,
      { organization_id: ids.school, resource_id: id, action: 'issue' },
    ],
    [`${QUALIFICATIONS}/policies/versions/${id}`, programme],
    [`${QUALIFICATIONS}/policies/current`, programme],
    [`${QUALIFICATIONS}/facts/versions/${id}`, programme],
  ] as const) {
    const response = await request(server())
      .get(path)
      .set('x-test-actor', ids.publisher)
      .query(query);
    expect([path, response.status]).toEqual([path, 404]);
  }
  // Same resource id in both tenants, the foreign row first: the own row wins.
  const own = 'a0000000-0000-4000-8000-000000000002';
  f.db.tables.research_governance_decisions.push({
    ...f.db.tables.research_governance_decisions[0],
    id: own,
    tenant_id: ids.tenant,
  });
  const current = await request(server())
    .get(`${PANELS}/current`)
    .set('x-test-actor', ids.publisher)
    .query({ organization_id: ids.school, resource_id: id, action: 'issue' })
    .expect(200);
  expect(current.body.id).toBe(own);
});
